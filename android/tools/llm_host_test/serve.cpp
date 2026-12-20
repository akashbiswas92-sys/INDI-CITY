// The app's engine core (engine.cpp) behind a line protocol on stdin/stdout, for driving it the
// way the app does from a test (e.g. the real game in a browser, with a fake window.IndiApp
// whose llmChat/llmStop are passed on to this program). Never packaged into the app.
//
//   llm_host_serve
//   stdin, one JSON object a line:
//     {"cmd":"load","path":"/x.gguf","n_ctx":4096,"max_ctx":6144,"kv_budget_mb":560}   (as the app)
//     {"cmd":"chat","id":7,"req":{…llama-server style request…}}   (one at a time, as ChatRunner)
//     {"cmd":"stop","id":7}
//     {"cmd":"unload"}
//   stdout, one JSON object a line, as the app's "llm" events:
//     {"id":7,"ev":"progress","processed":…,"total":…,"cached":…} · {"id":7,"ev":"delta","text":"…"}
//     {"id":7,"ev":"done","timings":{…}} · {"id":7,"ev":"error","message":"…"}
//     {"ev":"loaded","how":"…"} · {"ev":"unloaded"} · {"ev":"load-error","message":"…"}
//   Every line of a request also goes to $LLM_SERVE_LOG (when set), with the answer.
#include "engine.h"

#include <nlohmann/json.hpp>

#include <atomic>
#include <condition_variable>
#include <cstdio>
#include <cstdlib>
#include <deque>
#include <fstream>
#include <functional>
#include <iostream>
#include <mutex>
#include <string>
#include <thread>

using json = nlohmann::json;

static std::mutex g_out;
static void emit(const json & j) {
    std::lock_guard<std::mutex> lock(g_out);
    std::fputs((j.dump() + "\n").c_str(), stdout);
    std::fflush(stdout);
}

struct Job {
    std::function<void()> run;
};

int main() {
    const bool verbose = std::getenv("LLM_TEST_VERBOSE") != nullptr;
    indi::engine_init("", [verbose](int level, const std::string & line) {
        if (verbose || level >= 4) std::fprintf(stderr, "[llama %d] %s\n", level, line.c_str());
    });
    const char * log_path = std::getenv("LLM_SERVE_LOG");
    std::ofstream log;
    if (log_path) log.open(log_path, std::ios::app);

    indi::Engine engine;
    std::atomic<int> current{-1};
    std::atomic<bool> stop{false};

    // the engine thread: everything the engine does, in order
    std::mutex m;
    std::condition_variable cv;
    std::deque<Job> jobs;
    bool quit = false;
    std::thread worker([&] {
        for (;;) {
            Job j;
            {
                std::unique_lock<std::mutex> lock(m);
                cv.wait(lock, [&] { return quit || !jobs.empty(); });
                if (jobs.empty()) return;
                j = std::move(jobs.front());
                jobs.pop_front();
            }
            j.run();
        }
    });
    auto post = [&](std::function<void()> f) {
        std::lock_guard<std::mutex> lock(m);
        jobs.push_back({std::move(f)});
        cv.notify_one();
    };

    std::string line;
    while (std::getline(std::cin, line)) {
        if (line.empty()) continue;
        json c;
        try { c = json::parse(line); } catch (...) { emit({{"ev", "bad-line"}}); continue; }
        const std::string cmd = c.value("cmd", std::string());
        if (cmd == "load") {
            const std::string path = c.value("path", std::string());
            const int n_ctx = c.value("n_ctx", 6144);
            const int max_ctx = c.value("max_ctx", 0);
            const int budget = c.value("kv_budget_mb", 0);
            post([&, path, n_ctx, max_ctx, budget] {
                try { emit({{"ev", "loaded"}, {"how", engine.load(path, n_ctx, max_ctx, budget)}}); }
                catch (const std::exception & e) { emit({{"ev", "load-error"}, {"message", e.what()}}); }
            });
        } else if (cmd == "unload") {
            post([&] { engine.unload(); emit({{"ev", "unloaded"}}); });
        } else if (cmd == "stop") {
            if (current.load() == c.value("id", -2)) stop = true;
        } else if (cmd == "chat") {
            const int id = c.value("id", 0);
            if (current.load() != -1) { emit({{"id", id}, {"ev", "error"}, {"message", "busy"}}); continue; }
            current = id;
            stop = false;
            const std::string req = c.contains("req") ? (c["req"].is_string() ? c["req"].get<std::string>() : c["req"].dump()) : "{}";
            post([&, id, req] {
                struct S : indi::Sink {
                    int id; std::atomic<bool> * stop; std::string text;
                    void progress(int p, int t, int k) override { emit({{"id", id}, {"ev", "progress"}, {"processed", p}, {"total", t}, {"cached", k}}); }
                    void delta(const std::string & s) override { text += s; emit({{"id", id}, {"ev", "delta"}, {"text", s}}); }
                    bool stop_requested() override { return stop->load(); }
                } sink;
                sink.id = id;
                sink.stop = &stop;
                json done;
                try {
                    const std::string t = engine.chat(req, sink);
                    done = {{"id", id}, {"ev", "done"}, {"timings", json::parse(t.empty() ? "{}" : t)}};
                } catch (const std::exception & e) {
                    done = {{"id", id}, {"ev", "error"}, {"message", e.what()}};
                }
                if (log.is_open()) {
                    log << json({{"id", id}, {"req", json::parse(req, nullptr, false)}, {"answer", sink.text}, {"end", done}, {"stopped", stop.load()},
                                 {"cached_after", engine.cached_tokens()}}).dump() << "\n";
                    log.flush();
                }
                current = -1;
                emit(done);
            });
        } else {
            emit({{"ev", "bad-command"}, {"cmd", cmd}});
        }
    }
    {
        std::lock_guard<std::mutex> lock(m);
        quit = true;
        cv.notify_one();
    }
    worker.join();
    return 0;
}
