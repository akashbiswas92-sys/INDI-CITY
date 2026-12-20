// The host test of the app's model engine (see CMakeLists.txt next to this file).
//
//   llm_host_test <tiny chat model .gguf> [<a "thinking" model .gguf, e.g. Qwen3>]
//
// Checks: the text helpers (whole UTF-8 characters, stop words, UTF-16), loading (and the
// plain-word errors), prefix reuse (the second call reads only the new tokens),
// response_format json_object gives parseable JSON, the stop flag, max_tokens, stop words,
// UTF-8 safe pieces. Exit 0 when everything passed.
#include "engine.h"
#include "text_util.h"

#include <nlohmann/json.hpp>

#include <array>
#include <chrono>
#include <cstdlib>
#include <cstdio>
#include <fstream>
#include <functional>
#include <string>
#include <vector>

using json = nlohmann::json;

static int g_failed = 0;
static int g_passed = 0;

#define CHECK(cond, ...) do { \
    if (cond) { ++g_passed; } else { ++g_failed; std::printf("  FAIL %s:%d: %s  ", __FILE__, __LINE__, #cond); std::printf(__VA_ARGS__); std::printf("\n"); } \
} while (0)

static bool valid_utf8(const std::string & s) {
    const std::u16string u = indi::utf8_to_utf16(s);
    for (char16_t c : u) if (c == 0xFFFD) return false;
    return indi::utf16_to_utf8(u.data(), u.size()) == s;
}

struct TestSink : indi::Sink {
    std::vector<std::string> deltas;
    std::vector<std::array<int, 3>> progress_calls;
    std::function<bool(const TestSink &)> stop_when = [](const TestSink &) { return false; };
    bool all_valid = true;
    bool any_empty = false;

    void progress(int processed, int total, int cached) override { progress_calls.push_back({processed, total, cached}); }
    void delta(const std::string & t) override {
        if (t.empty()) any_empty = true;
        if (!valid_utf8(t)) all_valid = false;
        deltas.push_back(t);
    }
    bool stop_requested() override { return stop_when(*this); }
    std::string text() const { std::string s; for (auto & d : deltas) s += d; return s; }
};

static json run_chat(indi::Engine & e, const json & req, TestSink & sink, double * wall_ms = nullptr) {
    auto t0 = std::chrono::steady_clock::now();
    const std::string out = e.chat(req.dump(), sink);
    if (wall_ms) *wall_ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
    return json::parse(out);
}

static std::string world_prompt() {
    // a long system prompt, the same each time (like the game's world prompt)
    std::string s = "You are Mira, a friendly baker in a small city called Indi City. ";
    for (int i = 0; i < 30; ++i) {
        s += "Fact " + std::to_string(i + 1) + ": the bakery on street " + std::to_string(i + 3) +
             " sells bread, cakes and tea, and opens at " + std::to_string(6 + i % 4) + " in the morning. ";
    }
    s += "Answer in one short sentence.";
    return s;
}

static void test_text_helpers() {
    std::printf("text helpers\n");
    using namespace indi;
    const std::string namaste = "\xE0\xA4\xA8\xE0\xA4\xAE";       // "नम" (2 x 3 bytes)
    const std::string emoji = "\xF0\x9F\x98\x80";                   // 😀
    CHECK(utf8_whole_end("abc", 0, 3) == 3, "plain ASCII");
    CHECK(utf8_whole_end(namaste, 0, 6) == 6, "whole Devanagari");
    CHECK(utf8_whole_end(namaste, 0, 5) == 3, "cut in the 2nd character: hold it back");
    CHECK(utf8_whole_end(namaste, 0, 4) == 3, "only its first byte");
    CHECK(utf8_whole_end(emoji, 0, 3) == 0, "emoji cut after 3 of 4 bytes");
    CHECK(utf8_whole_end(emoji, 0, 4) == 4, "whole emoji");
    CHECK(utf8_whole_end("a" + emoji.substr(0, 1), 1, 2) == 1, "from offset");
    CHECK(stop_hold_back("hello wor", 0, {"world"}) == 3, "\"wor\" may start \"world\"");
    CHECK(stop_hold_back("hello", 0, {"world"}) == 0, "nothing to hold");
    CHECK(stop_hold_back("ab<", 0, {"<|end|>", "\n\n"}) == 1, "one byte of a stop word");
    CHECK(stop_hold_back("ab<", 3, {"<|end|>"}) == 0, "not before what was sent");
    CHECK(find_stop("one, two", 0, {","}) == 3, "find a stop word");
    CHECK(find_stop("one, two", 4, {","}) == std::string::npos, "not before from");
    const std::string mixed = "a" + namaste + emoji + "z";
    const std::u16string u = utf8_to_utf16(mixed);
    CHECK(u.size() == 1 + 2 + 2 + 1, "emoji is a surrogate pair (%zu units)", u.size());
    CHECK(utf16_to_utf8(u.data(), u.size()) == mixed, "UTF-16 round trip");
    const std::u16string broken = utf8_to_utf16(std::string("a\xC3"));
    CHECK(broken.size() == 2 && broken[1] == 0xFFFD, "a broken byte becomes U+FFFD");
    const char16_t lone[] = { u'a', (char16_t) 0xD800, u'b' };
    CHECK(utf16_to_utf8(lone, 3) == "a\xEF\xBF\xBD" "b", "a lone surrogate becomes U+FFFD");
}

static void test_cores() {
    std::printf("thread counts\n");
    using indi::choose_cores;
    auto c = choose_cores({}, 8);                                                   // no frequencies
    CHECK(c.prompt == 4 && c.answer == 4, "unknown 8 cores: %d/%d", c.prompt, c.answer);
    c = choose_cores({}, 1);
    CHECK(c.prompt == 1 && c.answer == 1, "1 core: %d/%d", c.prompt, c.answer);
    c = choose_cores({3200000, 2800000, 2800000, 2800000, 2000000, 2000000, 2000000, 2000000}, 8);   // 1 + 3 + 4
    CHECK(c.prompt == 4 && c.answer == 4, "1+3+4: %d/%d", c.prompt, c.answer);
    c = choose_cores({2400000, 2400000, 1800000, 1800000, 1800000, 1800000, 1800000, 1800000}, 8);   // 2 + 6
    CHECK(c.prompt == 4 && c.answer == 4, "2+6: %d/%d", c.prompt, c.answer);
    c = choose_cores({2800000, 2800000, 2800000, 2800000, 1800000, 1800000, 1800000, 1800000}, 8);   // 4 + 4
    CHECK(c.prompt == 4 && c.answer == 4, "4+4: %d/%d", c.prompt, c.answer);
    c = choose_cores({3360000, 2800000, 2800000, 2800000, 2800000, 2016000, 2016000, 2016000}, 8);   // 1 + 4 + 3 (S23 Ultra)
    CHECK(c.prompt == 4 && c.answer == 4, "1+4+3: %d/%d", c.prompt, c.answer);
    c = choose_cores({2000000, 2000000}, 2);
    CHECK(c.prompt == 2 && c.answer == 2, "2 alike: %d/%d", c.prompt, c.answer);
    c = choose_cores({2000000, 2000000, 2000000, 2000000}, 4);                     // one cluster of 4: 2 stay for the game
    CHECK(c.prompt == 2 && c.answer == 2, "4 alike: %d/%d", c.prompt, c.answer);
    c = choose_cores({2400000, 2400000, 1800000, 1800000, 1800000, 1800000}, 6);   // 2 + 4
    CHECK(c.prompt == 4 && c.answer == 4, "2+4: %d/%d", c.prompt, c.answer);
    std::printf("cache settings\n");
    using indi::choose_kv;
    using indi::kv_bytes;
    const indi::KvShape qwen17 = {28, 8 * 128, 8 * 128};     // Qwen3-1.7B: 28 layers, 8 KV heads of 128
    const long long MB = 1024LL * 1024;
    CHECK(kv_bytes(qwen17, {"f16", false, false, false}, 6144) == 672 * MB, "f16 at 6144: %lld MB", kv_bytes(qwen17, {"f16", false, false, false}, 6144) / MB);
    CHECK(kv_bytes(qwen17, {"q8_0 K + f16 V", true, false, false}, 4096) == 28LL * 4096 * (1088 + 2048), "q8_0 K + f16 V at 4096");
    CHECK(kv_bytes(qwen17, {"q8_0", true, true, true}, 6144) / MB == 357, "q8_0 at 6144");
    CHECK(kv_bytes(indi::KvShape{}, {"f16", false, false, false}, 6144) == 0, "unknown shape: 0");
    auto kv = choose_kv(qwen17, 6144, 1024 * MB);                       // 12 GB phones
    CHECK(kv.size() == 3 && std::string(kv[0].name) == "f16" && !kv[0].flash && !kv[0].k_q8 && !kv[0].v_q8, "12 GB: f16 first");
    CHECK(kv.back().k_q8 && kv.back().v_q8 && kv.back().flash, "the smallest last");
    kv = choose_kv(qwen17, 6144, 560 * MB);                              // 8 GB phones
    CHECK(kv.size() == 2 && kv[0].k_q8 && !kv[0].v_q8 && !kv[0].flash, "8 GB: q8_0 K + f16 V first");
    kv = choose_kv(qwen17, 6144, 384 * MB);                              // 6 GB phones
    CHECK(kv.size() == 1 && kv[0].k_q8 && kv[0].v_q8 && kv[0].flash, "6 GB: q8_0 only");
    kv = choose_kv(qwen17, 6144, 100 * MB);
    CHECK(kv.size() == 1 && kv[0].flash, "nothing fits: the smallest");
    CHECK(choose_kv(qwen17, 6144, 0).size() == 3, "no budget: all, fastest first");
    CHECK(choose_kv(indi::KvShape{}, 6144, 560 * MB).size() == 3, "unknown shape: all");
}

static void test_loading(indi::Engine & e, const std::string & scratch) {
    std::printf("loading errors\n");
    try { e.load(scratch + "/no-such-file.gguf", 512); CHECK(false, "a missing file loaded"); }
    catch (const indi::EngineError & err) { CHECK(std::string(err.what()) == "The model file is missing", "%s", err.what()); }
    const std::string bad = scratch + "/not-a-model.gguf";
    { std::ofstream f(bad, std::ios::binary); f << "this is not a model"; }
    try { e.load(bad, 512); CHECK(false, "a text file loaded"); }
    catch (const indi::EngineError & err) { CHECK(std::string(err.what()) == "This file is not a model the engine can read", "%s", err.what()); }
    const std::string half = scratch + "/broken.gguf";
    { std::ofstream f(half, std::ios::binary); f << "GGUF" << std::string(64, '\x01'); }
    try { e.load(half, 512); CHECK(false, "a broken GGUF loaded"); }
    catch (const indi::EngineError & err) { std::printf("  broken GGUF: %s\n", err.what()); CHECK(!e.loaded(), "nothing loaded"); }
    std::remove(bad.c_str());
    std::remove(half.c_str());
}

static void test_tiny_model(const std::string & path) {
    indi::Engine e;
    std::printf("load %s\n", path.c_str());
    auto t0 = std::chrono::steady_clock::now();
    const std::string how = e.load(path, 2048);
    std::printf("  how: %s, context %d, %.0f ms\n", how.c_str(), e.n_ctx(), std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count());
    CHECK(e.loaded() && e.loaded_path() == path, "loaded");
    CHECK(how.rfind("CPU, ", 0) == 0 && how.find("threads") != std::string::npos, "how: %s", how.c_str());
    std::printf("  cpu: %s\n", indi::engine_cpu().c_str());
    CHECK(!indi::engine_cpu().empty(), "the CPU library is named");

    const std::string sys = world_prompt();

    // 1. the first answer reads the whole prompt
    std::printf("prefix reuse\n");
    json req1 = {
        {"messages", json::array({ {{"role", "system"}, {"content", sys}}, {{"role", "user"}, {"content", "Hello! What do you sell?"}} })},
        {"temperature", 0}, {"max_tokens", 24}, {"cache_prompt", true}
    };
    TestSink s1;
    double wall1 = 0;
    json t1 = run_chat(e, req1, s1, &wall1);
    const std::string a1 = s1.text();
    std::printf("  1st: %s\n  answer: %s\n", t1.dump().c_str(), a1.c_str());
    CHECK(t1["cache_n"] == 0, "nothing cached at first");
    CHECK(!s1.progress_calls.empty(), "progress was reported");
    const int total1 = s1.progress_calls.empty() ? 0 : s1.progress_calls.back()[1];
    CHECK(t1["prompt_n"].get<int>() == total1, "the whole prompt was read (%d of %d)", t1["prompt_n"].get<int>(), total1);
    CHECK(total1 > 300, "the world prompt is long (%d tokens)", total1);
    CHECK(!a1.empty(), "an answer came");
    CHECK(t1["predicted_n"].get<int>() <= 24, "max_tokens 24");
    bool progress_ok = true;
    for (size_t i = 1; i < s1.progress_calls.size(); ++i) if (s1.progress_calls[i][0] < s1.progress_calls[i - 1][0]) progress_ok = false;
    CHECK(progress_ok && s1.progress_calls.back()[0] == total1, "progress goes up to the total");

    // 2. the next turn: the same world prompt and history, one new question: only the new part is read
    json req2 = req1;
    req2["messages"].push_back({{"role", "assistant"}, {"content", a1}});
    req2["messages"].push_back({{"role", "user"}, {"content", "When do you open?"}});
    TestSink s2;
    double wall2 = 0;
    json t2 = run_chat(e, req2, s2, &wall2);
    const int total2 = s2.progress_calls.back()[1];
    std::printf("  2nd: %s (total %d)\n  answer: %s\n", t2.dump().c_str(), total2, s2.text().c_str());
    CHECK(t2["cache_n"].get<int>() >= total1 - 2, "the 1st prompt was reused (%d cached, 1st prompt %d)", t2["cache_n"].get<int>(), total1);
    CHECK(t2["prompt_n"].get<int>() == total2 - t2["cache_n"].get<int>(), "only the rest was read");
    CHECK(t2["prompt_n"].get<int>() < total2 / 4, "the new part is small (%d of %d)", t2["prompt_n"].get<int>(), total2);
    CHECK(s2.progress_calls.front()[2] == t2["cache_n"].get<int>(), "progress names the cached tokens");

    // 3. the same request again: everything but the last token comes from memory
    TestSink s3;
    json t3 = run_chat(e, req2, s3);
    std::printf("  same again: %s\n", t3.dump().c_str());
    CHECK(t3["prompt_n"] == 1 && t3["cache_n"].get<int>() == total2 - 1, "only one token read again");
    CHECK(s3.text() == s2.text(), "greedy: the same answer");

    // 4. cache_prompt false: read everything again
    json req4 = req2;
    req4["cache_prompt"] = false;
    TestSink s4;
    json t4 = run_chat(e, req4, s4);
    CHECK(t4["cache_n"] == 0 && t4["prompt_n"].get<int>() == total2, "cache_prompt false reads all (%s)", t4.dump().c_str());

    // 5. JSON answers
    std::printf("json_object\n");
    // a 135M model may ramble until max_tokens (then the JSON is cut, which is not the engine's
    // fault): every answer that ended by itself must be a JSON object, and most must end by themselves
    int finished = 0;
    const int rounds = 6;
    for (int round = 0; round < rounds; ++round) {
        json rq = {
            {"messages", json::array({ {{"role", "system"}, {"content", "You are Mira, a friendly baker. Always reply with a small JSON object."}},
                                       {{"role", "user"}, {"content", "Reply as JSON with the keys \"say\" (your words) and \"mood\" (one word). A customer asks: do you have cake?"}} })},
            {"temperature", 0.7}, {"repeat_penalty", 1.15}, {"max_tokens", 300}, {"response_format", {{"type", "json_object"}}}, {"seed", 42 + round}
        };
        TestSink sj;
        json tj = run_chat(e, rq, sj);
        const std::string out = sj.text();
        const int n = tj["predicted_n"].get<int>();
        std::printf("  round %d (%d tokens): %s\n", round, n, out.c_str());
        CHECK(!out.empty() && out[0] == '{', "the answer starts as a JSON object");
        if (n >= 300) continue;
        ++finished;
        bool parsed = false;
        try { json v = json::parse(out); parsed = v.is_object(); } catch (...) {}
        CHECK(parsed, "the answer is a JSON object");
    }
    CHECK(finished * 2 > rounds, "most JSON answers ended by themselves (%d of %d)", finished, rounds);

    // 6. max_tokens
    std::printf("max_tokens\n");
    json rq6 = {
        {"messages", json::array({ {{"role", "user"}, {"content", "Count from 1 to 200, one number per line."}} })},
        {"temperature", 0}, {"max_tokens", 7}
    };
    TestSink s6;
    json t6 = run_chat(e, rq6, s6);
    std::printf("  %s: %s\n", t6.dump().c_str(), s6.text().c_str());
    CHECK(t6["predicted_n"] == 7, "exactly 7 tokens");

    // 7. stop words: the answer ends before the stop word, which is not sent
    std::printf("stop words\n");
    json rq7 = {
        {"messages", json::array({ {{"role", "user"}, {"content", "Count from 1 to 50, separated by commas: 1, 2, 3, ..."}} })},
        {"temperature", 0}, {"max_tokens", 60}, {"stop", json::array({",", "\n\n"})}
    };
    TestSink s7;
    json t7 = run_chat(e, rq7, s7);
    std::printf("  %s: [%s]\n", t7.dump().c_str(), s7.text().c_str());
    CHECK(s7.text().find(',') == std::string::npos, "no comma sent");
    CHECK(t7["predicted_n"].get<int>() < 60, "stopped at the stop word");

    // 8. the stop flag: after 5 pieces, and before anything
    std::printf("stop flag\n");
    TestSink s8;
    s8.stop_when = [](const TestSink & s) { return s.deltas.size() >= 5; };
    json rq8 = rq6;              // long counting
    rq8["max_tokens"] = 200;
    json t8 = run_chat(e, rq8, s8);
    std::printf("  %s: %zu pieces\n", t8.dump().c_str(), s8.deltas.size());
    CHECK(s8.deltas.size() <= 6 && t8["predicted_n"].get<int>() <= 8, "stopped soon after the flag");
    TestSink s9;
    s9.stop_when = [](const TestSink &) { return true; };
    json rq9 = req2;
    rq9["messages"].push_back({{"role", "assistant"}, {"content", s2.text()}});
    rq9["messages"].push_back({{"role", "user"}, {"content", std::string(2000, 'x').replace(0, 5, "Long ")}});
    json t9 = run_chat(e, rq9, s9);
    std::printf("  stopped at once: %s\n", t9.dump().c_str());
    CHECK(t9["predicted_n"] == 0 && s9.deltas.empty(), "nothing generated");
    // the engine still works after a stop, and the memory is consistent
    TestSink s10;
    json t10 = run_chat(e, req2, s10);
    CHECK(s10.text() == s2.text(), "after a stop the same answer as before (%s)", s10.text().c_str());
    std::printf("  after the stop: %s\n", t10.dump().c_str());

    // 9. UTF-8: Hindi and emoji are sent as whole characters only
    std::printf("utf-8\n");
    json rq11 = {
        {"messages", json::array({ {{"role", "user"}, {"content", "Repeat exactly: नमस्ते दुनिया 😀🎉 मेरा नाम मीरा है।"}} })},
        {"temperature", 0}, {"max_tokens", 80}
    };
    TestSink s11;
    json t11 = run_chat(e, rq11, s11);
    std::printf("  %zu pieces: %s\n", s11.deltas.size(), s11.text().c_str());
    CHECK(s11.all_valid, "every piece is valid UTF-8");
    CHECK(!s11.any_empty, "no empty pieces");
    CHECK(valid_utf8(s11.text()), "the whole answer is valid UTF-8");
    size_t non_ascii = 0;
    for (unsigned char c : s11.text()) if (c >= 0x80) ++non_ascii;
    std::printf("  %zu non-ASCII bytes in the answer\n", non_ascii);
    // force many cut characters: emoji one after the other
    json rq12 = {
        {"messages", json::array({ {{"role", "user"}, {"content", "😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀"}},
                                   {{"role", "assistant"}, {"content", "🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉"}},
                                   {{"role", "user"}, {"content", "Write only emoji, at least twenty."}} })},
        {"temperature", 0.9}, {"max_tokens", 60}, {"seed", 7}
    };
    TestSink s12;
    run_chat(e, rq12, s12);
    std::printf("  emoji: %zu pieces: %s\n", s12.deltas.size(), s12.text().c_str());
    CHECK(s12.all_valid && valid_utf8(s12.text()), "emoji pieces are whole");

    // 10. bad requests are refused in plain words
    std::printf("bad requests\n");
    for (const char * bad : { "not json", "{}", "{\"messages\": []}", "[1,2]" }) {
        TestSink sb;
        try { e.chat(bad, sb); CHECK(false, "accepted %s", bad); }
        catch (const indi::EngineError & err) { std::printf("  %s -> %s\n", bad, err.what()); CHECK(true, ""); }
    }

    // 11. unload, then load again
    e.unload();
    CHECK(!e.loaded() && e.cached_tokens() == 0, "unloaded");
    e.load(path, 1024);
    TestSink s13;
    json t13 = run_chat(e, req1, s13);
    CHECK(s13.text() == a1, "loaded again: the same greedy answer");

    // 12. a JSON schema the grammar maker can't use: answered without the grammar, no error
    std::printf("grammar fallback\n");
    json rq14 = rq6;
    rq14["response_format"] = {{"type", "json_object"}, {"schema", {{"type", "no-such-type"}, {"$ref", "#/nowhere"}}}};
    TestSink s14;
    json t14 = run_chat(e, rq14, s14);
    std::printf("  %s: %s\n", t14.dump().c_str(), s14.text().c_str());
    CHECK(t14["predicted_n"] == 7 && !s14.text().empty(), "answered without the grammar");

    // 13. a conversation longer than the context: refused in plain words, the engine still works
    std::printf("too long\n");
    std::string longtext;
    for (int i = 0; i < 400; ++i) longtext += "word" + std::to_string(i) + " ";
    json rq15 = { {"messages", json::array({ {{"role", "user"}, {"content", longtext}} })}, {"max_tokens", 4} };
    TestSink s15;
    try { e.chat(rq15.dump(), s15); CHECK(false, "a too long conversation was accepted"); }
    catch (const indi::EngineError & err) {
        std::printf("  -> %s\n", err.what());
        CHECK(std::string(err.what()).rfind("The conversation is too long", 0) == 0, "plain words");
    }
    TestSink s16;
    run_chat(e, req1, s16);
    CHECK(s16.text() == a1, "after that, the same answer as before");
}

// 14. as the app loads it: a small context that grows once for a longer conversation, and the
// cache kind chosen by the memory budget
static void test_growing(const std::string & path) {
    std::printf("growing context\n");
    indi::Engine e;
    std::string how = e.load(path, 1024, 2048, 1);              // a budget of 1 MB: nothing fits, the smallest
    std::printf("  how: %s\n", how.c_str());
    CHECK(e.n_ctx() == 1024, "starts at 1024: %d", e.n_ctx());
    CHECK(how.find("cache q8_0, 1024 · ") != std::string::npos, "the smallest cache, its size in MB: %s", how.c_str());
    CHECK(e.kv_mb() > 0 && e.work_mb() > 0, "sizes from llama.cpp: %d + %d MB", e.kv_mb(), e.work_mb());
    const int small_kv = e.kv_mb();
    std::string text;
    for (int i = 0; i < 400; ++i) text += "word" + std::to_string(i) + " ";
    json rq = { {"messages", json::array({ {{"role", "user"}, {"content", text + "Say hi."}} })}, {"max_tokens", 4}, {"temperature", 0} };
    TestSink s1;
    json t = run_chat(e, rq, s1);
    std::printf("  after a long one: %s · %s\n", e.how().c_str(), t.dump().c_str());
    CHECK(e.n_ctx() == 2048, "grew to 2048: %d", e.n_ctx());
    CHECK(e.kv_mb() >= 2 * small_kv - 1, "the cache doubled: %d MB", e.kv_mb());
    CHECK(e.how().find("cache q8_0, 2048 · ") != std::string::npos, "the words say so: %s", e.how().c_str());
    CHECK(t["predicted_n"].get<int>() >= 1, "answered");
    TestSink s2;
    json t2 = run_chat(e, rq, s2);
    CHECK(t2["cache_n"].get<int>() > 1000, "the next one reuses the memory: %d", t2["cache_n"].get<int>());
    CHECK(s2.text() == s1.text(), "the same answer again");
    // a big budget: f16, the fastest
    how = e.load(path, 1024, 2048, 4096);
    CHECK(how.find("cache f16, 1024 · ") != std::string::npos, "a big budget: f16: %s", how.c_str());
    // a conversation longer than even the biggest context: refused as before
    std::string longer;
    for (int i = 0; i < 1200; ++i) longer += "word" + std::to_string(i) + " ";
    json rq3 = { {"messages", json::array({ {{"role", "user"}, {"content", longer}} })}, {"max_tokens", 4} };
    TestSink s3;
    try { e.chat(rq3.dump(), s3); CHECK(false, "too long for 2048 was accepted"); }
    catch (const indi::EngineError & err) {
        CHECK(std::string(err.what()).rfind("The conversation is too long", 0) == 0, "plain words: %s", err.what());
    }
    CHECK(e.loaded() && e.n_ctx() == 2048, "still loaded, grown");
}

static void test_thinking_model(const std::string & path) {
    indi::Engine e;
    std::printf("thinking model %s\n", path.c_str());
    const std::string how = e.load(path, 6144);   // no budget, never grows: the fastest cache
    std::printf("  how: %s, context %d\n", how.c_str(), e.n_ctx());
    // the game's own way of asking: no reasoning first, JSON answer
    json rq = {
        {"messages", json::array({ {{"role", "system"}, {"content", world_prompt()}},
                                   {{"role", "user"}, {"content", "Answer as JSON: {\"say\": \"your words\", \"mood\": \"one word\"}. A customer asks: do you have cake?"}} })},
        {"temperature", 0.7}, {"max_tokens", 200}, {"response_format", {{"type", "json_object"}}},
        {"chat_template_kwargs", {{"enable_thinking", false}}}
    };
    TestSink s;
    json t = run_chat(e, rq, s);
    std::string out = s.text();
    std::printf("  %s\n  answer: %s\n", t.dump().c_str(), out.c_str());
    bool parsed = false;
    try { parsed = json::parse(out).is_object(); } catch (...) {}
    CHECK(parsed, "JSON object from the thinking model with enable_thinking false");
    TestSink s2;
    json t2 = run_chat(e, rq, s2);
    std::printf("  again: %s\n", t2.dump().c_str());
    CHECK(t2["prompt_n"].get<int>() <= 2, "the same prompt is reused");

    // DRY sees the whole conversation, as in llama-server: asked to repeat a long line exactly,
    // the greedy answer copies it; with DRY it may not copy it whole
    const std::string line = "The quick brown fox jumps over the lazy dog near the old bakery on street seven every single morning.";
    json rr = {
        {"messages", json::array({ {{"role", "user"}, {"content", "Repeat this sentence exactly, nothing else: " + line}} })},
        {"temperature", 0}, {"max_tokens", 40}, {"chat_template_kwargs", {{"enable_thinking", false}}}
    };
    TestSink c1;
    run_chat(e, rr, c1);
    std::printf("  copy: %s\n", c1.text().c_str());
    rr["dry_multiplier"] = 1.0;
    TestSink c2;
    run_chat(e, rr, c2);
    std::printf("  copy with DRY: %s\n", c2.text().c_str());
    CHECK(c1.text().find("lazy dog near the old bakery") != std::string::npos, "without DRY the line is copied");
    CHECK(c2.text().find("lazy dog near the old bakery") == std::string::npos, "with DRY it is not copied whole");
}

int main(int argc, char ** argv) {
    if (argc < 2) {
        std::fprintf(stderr, "use: %s <tiny chat model .gguf> [<thinking model .gguf>]\n", argv[0]);
        return 2;
    }
    const bool verbose = std::getenv("LLM_TEST_VERBOSE") != nullptr;
    const bool ok = indi::engine_init("", [verbose](int level, const std::string & line) {
        if (verbose || level >= 4) std::fprintf(stderr, "[llama %d] %s\n", level, line.c_str());
    });
    std::printf("backends: %s (%s), fast cores here: %d\n", indi::engine_backends().c_str(), ok ? "ok" : "NONE", indi::fast_core_count());
    CHECK(ok, "a CPU backend");

    test_text_helpers();
    test_cores();
    std::string scratch = std::getenv("TMPDIR") ? std::getenv("TMPDIR") : "/tmp";
    {
        indi::Engine e;
        test_loading(e, scratch);
    }
    try {
        test_tiny_model(argv[1]);
        test_growing(argv[1]);
        if (argc > 2) test_thinking_model(argv[2]);
    } catch (const std::exception & ex) {
        ++g_failed;
        std::printf("  FAIL: unexpected error: %s\n", ex.what());
    }
    std::printf("\n%d passed, %d failed\n", g_passed, g_failed);
    return g_failed == 0 ? 0 : 1;
}
