// The model engine's core: see engine.h. No JNI here.
#include "engine.h"
#include "text_util.h"

#include "chat.h"
#include "common.h"
#include "log.h"
#include "llama.h"
#include "json-schema-to-grammar.h"
#include "sampling.h"

#include <nlohmann/json.hpp>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <deque>
#include <fstream>
#include <map>
#include <memory>
#include <mutex>
#include <new>
#include <thread>

using json = nlohmann::json;

namespace indi {

namespace {

constexpr int DEFAULT_CTX = 4096;   // a talk of the game: about 2,800 tokens and the answer (ChatRunner)
constexpr int N_BATCH     = 512;
constexpr int N_UBATCH    = 256;
constexpr int MAX_THREADS = 4;      // see choose_cores()

// ---- the log: to the app's sink, and the last problems kept to explain a failed load ----

std::mutex        g_log_mutex;
LogFn             g_log;
std::deque<std::string> g_problems;     // the last warning and error lines
int               g_last_level = GGML_LOG_LEVEL_INFO;
std::string       g_line;               // a line that came in pieces
std::string       g_backends;
std::string       g_cpu;                // which CPU library and what it uses, e.g. "armv9.0 (dotprod i8mm sve2 fp16 repack)"
std::string       g_variant;            // from the loader's line "loaded CPU backend from …/libggml-cpu-android_armv9.0_1.so"
bool              g_inited = false;
bool              g_measure = false;    // while a context is made: add up its buffers from the log
double            g_kv_mib = 0;         // "llama_kv_cache:        CPU KV buffer size =   448.00 MiB"
double            g_work_mib = 0;       // "llama_context:        CPU compute buffer size =    70.50 MiB"

// the number of MiB in a line "… size = 448.00 MiB" after `key`; -1 when it is not such a line
double mib_after(const std::string & line, const char * key) {
    const size_t at = line.find(key);
    if (at == std::string::npos) return -1;
    const size_t eq = line.find('=', at);
    if (eq == std::string::npos) return -1;
    const double v = std::atof(line.c_str() + eq + 1);
    return v >= 0 && line.find("MiB", eq) != std::string::npos ? v : -1;
}

void on_log(ggml_log_level level, const char * text, void * /*user*/) {
    if (text == nullptr) return;
    std::lock_guard<std::mutex> lock(g_log_mutex);
    int lv = level;
    if (level == GGML_LOG_LEVEL_CONT) lv = g_last_level;     // the rest of the line before
    else g_last_level = level;
    if (lv < GGML_LOG_LEVEL_INFO) return;                    // INFO and above only
    g_line += text;
    if (g_line.empty() || g_line.back() != '\n') return;     // wait for the end of the line
    g_line.pop_back();
    {
        const size_t at = g_line.find("loaded CPU backend from ");
        if (at != std::string::npos) {
            std::string f = g_line.substr(g_line.find_last_of('/') == std::string::npos ? at + 24 : g_line.find_last_of('/') + 1);
            for (const char * pre : {"libggml-cpu-android_", "libggml-cpu-", "libggml-"}) {
                if (f.rfind(pre, 0) == 0) { f = f.substr(strlen(pre)); break; }
            }
            const size_t so = f.find(".so");
            if (so != std::string::npos) f.resize(so);
            g_variant = f;
        }
    }
    if (g_measure) {
        const double kv = mib_after(g_line, "KV buffer size");
        if (kv >= 0) g_kv_mib += kv;
        const double work = mib_after(g_line, "compute buffer size");
        if (work >= 0) g_work_mib += work;
    }
    if (lv >= GGML_LOG_LEVEL_WARN) {
        g_problems.push_back(g_line);
        if (g_problems.size() > 24) g_problems.pop_front();
    }
    if (g_log) g_log(lv, g_line);
    g_line.clear();
}

void clear_problems() {
    std::lock_guard<std::mutex> lock(g_log_mutex);
    g_problems.clear();
}

std::string problems_lowercase() {
    std::lock_guard<std::mutex> lock(g_log_mutex);
    std::string all;
    for (const auto & p : g_problems) { all += p; all += '\n'; }
    std::transform(all.begin(), all.end(), all.begin(), [](unsigned char c) { return (char) std::tolower(c); });
    return all;
}

void log_line(int level, const std::string & line) {
    LogFn fn;
    {
        std::lock_guard<std::mutex> lock(g_log_mutex);
        fn = g_log;
    }
    if (fn) fn(level, line);
}

bool has(const std::string & hay, const char * needle) { return hay.find(needle) != std::string::npos; }

// ---- reading the request ----

double num(const json & j, const char * key, double def) {
    auto it = j.find(key);
    if (it == j.end() || !it->is_number()) return def;
    const double v = it->get<double>();
    return std::isfinite(v) ? v : def;
}

std::string message_text(const json & content) {
    if (content.is_string()) return content.get<std::string>();
    if (content.is_null()) return "";
    if (content.is_array()) {                    // [{type:"text", text:"…"}, …]
        std::string s;
        for (const auto & part : content) {
            if (part.is_object() && part.value("type", std::string("text")) == "text" && part.contains("text") && part["text"].is_string()) {
                s += part["text"].get<std::string>();
            }
        }
        return s;
    }
    throw EngineError("The request has a message whose text is not text");
}

bool is_gguf(const std::string & path) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return false;
    char magic[4] = {0, 0, 0, 0};
    f.read(magic, 4);
    return f.gcount() == 4 && std::memcmp(magic, "GGUF", 4) == 0;
}

bool file_exists(const std::string & path) {
    std::ifstream f(path, std::ios::binary);
    return (bool) f;
}

double ms_since(std::chrono::steady_clock::time_point t0) {
    return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
}

}  // namespace

// ---- once per process ----

// "armv9.0_1 (dotprod i8mm sve2 fp16 repack openmp)": the CPU library the loader chose for this
// phone and the features it uses (what decides how fast the model runs)
static std::string cpu_features(ggml_backend_reg_t reg) {
    std::string variant;
    {
        std::lock_guard<std::mutex> lock(g_log_mutex);
        variant = g_variant;
    }
    std::string feats;
    if (reg) {
        auto get = (ggml_backend_get_features_t) ggml_backend_reg_get_proc_address(reg, "ggml_backend_get_features");
        if (get) {
            static const std::pair<const char *, const char *> wanted[] = {
                {"DOTPROD", "dotprod"}, {"MATMUL_INT8", "i8mm"}, {"SVE", "sve"}, {"SVE2", "sve2"}, {"SME", "sme"},
                {"FP16_VA", "fp16"}, {"AVX2", "avx2"}, {"AVX512", "avx512"}, {"REPACK", "repack"}, {"OPENMP", "openmp"},
            };
            for (ggml_backend_feature * f = get(reg); f && f->name; ++f) {
                for (const auto & w : wanted) {
                    if (std::strcmp(f->name, w.first) == 0 && f->value && std::strcmp(f->value, "0") != 0) {
                        if (!feats.empty()) feats += ' ';
                        feats += w.second;
                    }
                }
            }
        }
    }
    std::string out = variant.empty() ? std::string("built-in") : variant;
    if (!feats.empty()) out += " (" + feats + ")";
    return out;
}

bool engine_init(const std::string & backend_dir, LogFn log) {
    {
        std::lock_guard<std::mutex> lock(g_log_mutex);
        g_log = std::move(log);
    }
    if (g_inited) return !g_backends.empty();
    llama_log_set(on_log, nullptr);
    // common's own log (sampling, chat templates) prints to stdout: errors only
    common_log_set_verbosity_thold(-1);
    ggml_backend_load_all_from_path(backend_dir.empty() ? nullptr : backend_dir.c_str());
    llama_backend_init();
    g_inited = true;
    std::string names;
    for (size_t i = 0; i < ggml_backend_dev_count(); ++i) {
        ggml_backend_dev_t dev = ggml_backend_dev_get(i);
        if (ggml_backend_dev_type(dev) == GGML_BACKEND_DEVICE_TYPE_CPU) {
            names = "CPU";
            ggml_backend_reg_t reg = ggml_backend_dev_backend_reg(dev);
            g_cpu = cpu_features(reg);
            log_line(GGML_LOG_LEVEL_INFO, std::string("CPU backend: ") + (reg ? ggml_backend_reg_name(reg) : "?") +
                                              ", " + ggml_backend_dev_description(dev));
        }
    }
    g_backends = names;
    log_line(GGML_LOG_LEVEL_INFO, std::string("llama.cpp system: ") + llama_print_system_info());
    return !g_backends.empty();
}

std::string engine_backends() { return g_backends; }

std::string engine_cpu() { return g_cpu; }

namespace {
// each core's cpuinfo_max_freq (kHz); 0 for a core that does not say
std::vector<long> core_freqs() {
    std::vector<long> f;
    for (int i = 0; i < 64; ++i) {
        std::ifstream in("/sys/devices/system/cpu/cpu" + std::to_string(i) + "/cpufreq/cpuinfo_max_freq");
        if (!in) {
            if (i >= (int) std::thread::hardware_concurrency()) break;
            f.push_back(0);
            continue;
        }
        long khz = 0;
        if (!(in >> khz) || khz < 0) khz = 0;
        f.push_back(khz);
    }
    return f;
}
}  // namespace

long long kv_bytes(const KvShape & shape, const KvChoice & c, int n_ctx) {
    if (shape.n_layer <= 0 || n_ctx <= 0) return 0;
    // per number: f16 2 bytes; q8_0 34 bytes for a block of 32
    const auto row = [](long long n, bool q8) { return q8 ? (n + 31) / 32 * 34 : n * 2; };
    return (long long) shape.n_layer * n_ctx * (row(shape.k_per_layer, c.k_q8) + row(shape.v_per_layer, c.v_q8));
}

std::vector<KvChoice> choose_kv(const KvShape & shape, int n_ctx, long long budget_bytes) {
    // Measured with the game's own talks (Qwen3-1.7B, 2,769-token prompt, 2 threads on the
    // computer): q8_0 K and V with flash attention: reading 48, writing 5.6 tokens a second;
    // q8_0 K + f16 V: 84 and 8.5; f16 K and V: 89 and 10.5. (On a CPU the flash-attention path
    // turns each quantized V row back into numbers for every token it reads: slow.)
    const std::vector<KvChoice> all = {
        {"f16", false, false, false},
        {"q8_0 K + f16 V", true, false, false},
        {"q8_0", true, true, true},
    };
    if (budget_bytes <= 0 || shape.n_layer <= 0) return all;
    for (size_t i = 0; i < all.size(); ++i) {
        if (kv_bytes(shape, all[i], n_ctx) <= budget_bytes) return std::vector<KvChoice>(all.begin() + (long) i, all.end());
    }
    return {all.back()};
}

namespace {
// a whole number from the model file's metadata ("qwen3.attention.key_length"); def when missing
long meta_int(const llama_model * model, const std::string & key, long def) {
    char buf[64] = {0};
    if (llama_model_meta_val_str(model, key.c_str(), buf, sizeof(buf)) <= 0) return def;
    char * end = nullptr;
    const long v = std::strtol(buf, &end, 10);
    return end != buf && v > 0 ? v : def;
}

KvShape shape_of(const llama_model * model) {
    KvShape s;
    s.n_layer = llama_model_n_layer(model);
    const int heads = llama_model_n_head(model), heads_kv = llama_model_n_head_kv(model);
    if (s.n_layer <= 0 || heads <= 0 || heads_kv <= 0) return KvShape{};
    char arch[64] = {0};
    llama_model_meta_val_str(model, "general.architecture", arch, sizeof(arch));
    const long head = llama_model_n_embd(model) / heads;
    const long k = meta_int(model, std::string(arch) + ".attention.key_length", head);
    const long v = meta_int(model, std::string(arch) + ".attention.value_length", k);
    s.k_per_layer = (int) (heads_kv * k);
    s.v_per_layer = (int) (heads_kv * v);
    return s;
}

int mb_of(double mib) { return (int) std::lround(mib); }
}  // namespace

// two cores stay for the game (its drawing and its page) on phones with more than 2
static int headroom(int n) { return n > 2 ? n - 2 : n; }

CoreChoice choose_cores(const std::vector<long> & khz, int n_cores) {
    const int n = std::max(1, n_cores);
    std::map<long, int, std::greater<long>> per_freq;   // fastest first
    int counted = 0;
    for (long k : khz) {
        if (k > 0) { per_freq[k]++; counted++; }
    }
    CoreChoice c;
    if (counted == 0) {
        c.prompt = c.answer = std::min({MAX_THREADS, std::max(2, n / 2), headroom(n)});
        if (n == 1) c.prompt = c.answer = 1;
        return c;
    }
    const int all = std::max(counted, n);
    // reading the prompt (all the cores' sums at once): the fastest clusters until at least half
    // of all cores are counted
    int take = 0;
    for (const auto & kv : per_freq) {
        take += kv.second;
        if (take * 2 >= all) break;
    }
    // at most 4, as llama.cpp's own Android example: the game draws the city on the same phone at
    // the same time, and a thread that has to wait for a core holds up all the others
    c.prompt = std::max(1, std::min({MAX_THREADS, take, headroom(n)}));
    // writing the answer (one token at a time: each step waits for the slowest thread): the
    // cores outside the slowest ("little") cluster, but at least 4 when the prompt uses that
    // many, and never more than the prompt uses
    int big = 0;
    if (per_freq.size() >= 2) {
        const long slowest = per_freq.rbegin()->first;
        for (const auto & kv : per_freq) if (kv.first != slowest) big += kv.second;
    }
    c.answer = std::min(c.prompt, std::max(big, std::min(4, c.prompt)));
    c.answer = std::max(1, std::min(MAX_THREADS, c.answer));
    return c;
}

int fast_core_count() {
    return choose_cores(core_freqs(), (int) std::max(1u, std::thread::hardware_concurrency())).prompt;
}

// ---- the engine ----

Engine::Engine() = default;

Engine::~Engine() { unload(); }

int Engine::n_ctx() const { return ctx_ ? (int) llama_n_ctx(ctx_) : 0; }

void Engine::unload() {
    if (tmpls_) { common_chat_templates_free(tmpls_); tmpls_ = nullptr; }
    if (ctx_)   { llama_free(ctx_); ctx_ = nullptr; }
    if (model_) { llama_model_free(model_); model_ = nullptr; }
    cache_.clear();
    path_.clear();
    how_.clear();
    kv_mb_ = work_mb_ = 0;
    max_ctx_ = 0;
}

std::string Engine::load(const std::string & path, int n_ctx, int max_ctx, int kv_budget_mb) {
    unload();
    if (!g_inited) throw EngineError("The model engine was not started");
    if (!file_exists(path)) throw EngineError("The model file is missing");
    if (!is_gguf(path)) throw EngineError("This file is not a model the engine can read");

    clear_problems();
    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;                       // the CPU only
    mp.load_mode    = LLAMA_LOAD_MODE_MMAP;    // read straight from the file, never locked in memory
    try {
        model_ = llama_model_load_from_file(path.c_str(), mp);
    } catch (const std::bad_alloc &) {
        model_ = nullptr;
        throw EngineError("Not enough memory for this model");
    }
    if (!model_) {
        const std::string why = problems_lowercase();
        if (has(why, "unknown model architecture") || has(why, "unsupported model")) {
            throw EngineError("This kind of model is not supported by the engine");
        }
        if (has(why, "memory") || has(why, "alloc") || has(why, "mmap") || has(why, "enomem")) {
            throw EngineError("Not enough memory for this model");
        }
        throw EngineError("This file is not a model the engine can read");
    }

    if (n_ctx <= 0) n_ctx = DEFAULT_CTX;
    const int trained = llama_model_n_ctx_train(model_);
    if (trained > 0 && n_ctx > trained) n_ctx = trained;
    if (max_ctx < n_ctx) max_ctx = n_ctx;
    if (trained > 0 && max_ctx > trained) max_ctx = trained;
    max_ctx_ = max_ctx;
    const CoreChoice cores = choose_cores(core_freqs(), (int) std::max(1u, std::thread::hardware_concurrency()));
    n_threads_ = cores.prompt;
    n_threads_answer_ = cores.answer;

    // The conversation's memory (KV cache): the fastest kind whose cache for the biggest context
    // fits in the budget the app gives for this phone (so it stays the same when it grows), then
    // smaller ones when it cannot be made.
    shape_ = shape_of(model_);
    bool made = false;
    for (const KvChoice & kv : choose_kv(shape_, max_ctx_, kv_budget_mb > 0 ? (long long) kv_budget_mb * 1048576LL : 0)) {
        if (make_context(n_ctx, kv)) { made = true; break; }
        log_line(GGML_LOG_LEVEL_WARN, std::string("the context with the ") + kv.name + " cache could not be made: trying a smaller one");
    }
    if (!made) {
        unload();
        throw EngineError("Not enough memory for this model");
    }

    try {
        auto t = common_chat_templates_init(model_, "");
        tmpls_ = t.release();
    } catch (const std::exception & e) {
        log_line(GGML_LOG_LEVEL_ERROR, std::string("chat template: ") + e.what());
        tmpls_ = nullptr;
    }
    if (!tmpls_) {
        unload();
        throw EngineError("This model's way of writing a chat could not be read");
    }

    path_ = path;
    describe();
    return how_;
}

// Makes the context for n_ctx tokens with the cache kv (none before). False when it cannot be made.
bool Engine::make_context(int n_ctx, const KvChoice & kv) {
    llama_context_params cp = llama_context_default_params();
    cp.n_ctx           = (uint32_t) n_ctx;
    cp.n_batch         = N_BATCH;
    cp.n_ubatch        = N_UBATCH;
    cp.n_seq_max       = 1;
    cp.n_threads       = n_threads_answer_;    // one token at a time
    cp.n_threads_batch = n_threads_;           // the prompt, 512 tokens at a time
    cp.flash_attn_type = kv.flash ? LLAMA_FLASH_ATTN_TYPE_AUTO : LLAMA_FLASH_ATTN_TYPE_DISABLED;
    cp.type_k = kv.k_q8 ? GGML_TYPE_Q8_0 : GGML_TYPE_F16;
    cp.type_v = kv.v_q8 ? GGML_TYPE_Q8_0 : GGML_TYPE_F16;
    {
        std::lock_guard<std::mutex> lock(g_log_mutex);
        g_measure = true;
        g_kv_mib = g_work_mib = 0;
    }
    try {
        ctx_ = llama_init_from_model(model_, cp);
    } catch (const std::bad_alloc &) {
        ctx_ = nullptr;
    }
    double kv_mib, work_mib;
    {
        std::lock_guard<std::mutex> lock(g_log_mutex);
        g_measure = false;
        kv_mib = g_kv_mib;
        work_mib = g_work_mib;
    }
    if (!ctx_) return false;
    kv_ = kv;
    // the sizes llama.cpp said; when its log did not say, the cache as worked out
    kv_mb_ = kv_mib > 0 ? mb_of(kv_mib) : mb_of(kv_bytes(shape_, kv, (int) llama_n_ctx(ctx_)) / 1048576.0);
    work_mb_ = mb_of(work_mib);
    return true;
}

// The words load() returns, for the context as it is now.
void Engine::describe() {
    const int n = n_ctx();
    char desc[128] = {0};
    llama_model_desc(model_, desc, sizeof(desc));
    log_line(GGML_LOG_LEVEL_INFO, std::string("loaded ") + desc + ", context " + std::to_string(n) + " (up to " + std::to_string(max_ctx_) + ")" +
                                      ", threads " + std::to_string(n_threads_) + " (prompt) / " + std::to_string(n_threads_answer_) + " (answer)" +
                                      ", cache " + kv_.name + " " + std::to_string(kv_mb_) + " MB, work " + std::to_string(work_mb_) + " MB");
    how_ = "CPU, " + std::to_string(n_threads_) + (n_threads_ == 1 ? " thread" : " threads") +
           (n_threads_answer_ != n_threads_ ? " (" + std::to_string(n_threads_answer_) + " writing)" : std::string()) +
           (g_cpu.empty() ? std::string() : " · " + g_cpu) + " · cache " + kv_.name + ", " + std::to_string(n) +
           " · " + std::to_string(kv_mb_) + " MB";
}

// A conversation needs room for `need` tokens: when the context is smaller and may grow, it is
// made again at its biggest size (the memory of the talk so far is read again). When that
// cannot be made, the context of before is made again; when not even that works, the model is
// unloaded ("Not enough memory").
void Engine::grow_for(int need) {
    const int now = n_ctx();
    if (need <= now || now >= max_ctx_) return;
    const KvChoice kv = kv_;
    log_line(GGML_LOG_LEVEL_INFO, "a conversation needs " + std::to_string(need) + " tokens: the context grows from " +
                                      std::to_string(now) + " to " + std::to_string(max_ctx_));
    llama_free(ctx_);
    ctx_ = nullptr;
    cache_.clear();
    if (make_context(max_ctx_, kv)) { describe(); return; }
    log_line(GGML_LOG_LEVEL_WARN, "the bigger context could not be made: keeping " + std::to_string(now));
    if (make_context(now, kv)) { describe(); return; }
    unload();
    throw EngineError("Not enough memory for this model");
}

// One try at an answer: with the JSON grammar, or (after a grammar failure) without.
struct Engine::Attempt {
    std::vector<common_chat_msg> messages;
    std::map<std::string, std::string> kwargs;
    bool        enable_thinking = true;
    bool        json_object = false;
    std::string json_schema;               // set when json_object
    common_params_sampling sampling;
    std::vector<std::string> stops;
    int         max_tokens = -1;           // <= 0: until the end
    bool        cache_prompt = true;
    int         repeat_last_n = 64;        // -1: the whole context
    int         dry_last_n = -1;           // -1: the whole context
};

std::string Engine::chat(const std::string & request_json, Sink & sink) {
    if (!loaded()) throw EngineError("No model is loaded");

    json req;
    try {
        req = json::parse(request_json);
    } catch (const std::exception &) {
        throw EngineError("The request is not valid JSON");
    }
    if (!req.is_object()) throw EngineError("The request is not a JSON object");
    if (!req.contains("messages") || !req["messages"].is_array() || req["messages"].empty()) {
        throw EngineError("The request has no messages");
    }

    Attempt a;
    for (const auto & m : req["messages"]) {
        if (!m.is_object()) throw EngineError("The request has a message that is not an object");
        common_chat_msg msg;
        msg.role = m.value("role", std::string("user"));
        msg.content = m.contains("content") ? message_text(m["content"]) : "";
        a.messages.push_back(std::move(msg));
    }

    // chat_template_kwargs: handed to the template as JSON values; enable_thinking default true
    if (req.contains("chat_template_kwargs") && req["chat_template_kwargs"].is_object()) {
        for (const auto & kv : req["chat_template_kwargs"].items()) {
            a.kwargs[kv.key()] = kv.value().dump();
            if (kv.key() == "enable_thinking" && kv.value().is_boolean()) a.enable_thinking = kv.value().get<bool>();
        }
    }

    if (req.contains("response_format") && req["response_format"].is_object()) {
        const auto & rf = req["response_format"];
        const std::string type = rf.value("type", std::string());
        if (type == "json_object") {
            a.json_object = true;
            json schema = rf.contains("schema") && rf["schema"].is_object() ? rf["schema"] : json::object();
            if (schema.empty()) schema["type"] = "object";
            a.json_schema = schema.dump();
        }
    }

    auto & sp = a.sampling;
    sp.temp           = (float) num(req, "temperature", 0.8);
    if (sp.temp < 0.0f) sp.temp = 0.0f;
    sp.top_k          = (int32_t) num(req, "top_k", 40);
    sp.top_p          = (float) num(req, "top_p", 0.95);
    sp.min_p          = (float) num(req, "min_p", 0.05);
    sp.penalty_repeat = (float) num(req, "repeat_penalty", 1.0);
    if (sp.penalty_repeat <= 0.0f) sp.penalty_repeat = 1.0f;
    sp.penalty_freq    = (float) num(req, "frequency_penalty", 0.0);
    sp.penalty_present = (float) num(req, "presence_penalty", 0.0);
    // how far back the penalties look (llama-server's names; -1: the whole context, as there)
    a.repeat_last_n    = (int) num(req, "repeat_last_n", 64);
    // DRY ("don't repeat yourself"): longer and longer copies of what is already in the
    // conversation cost more and more (off unless asked, as in llama-server)
    sp.dry_multiplier     = (float) num(req, "dry_multiplier", 0.0);
    sp.dry_base           = (float) num(req, "dry_base", 1.75);
    sp.dry_allowed_length = (int32_t) num(req, "dry_allowed_length", 2);
    a.dry_last_n          = (int) num(req, "dry_penalty_last_n", -1);
    if (!std::isfinite(sp.dry_multiplier) || sp.dry_multiplier < 0.0f) sp.dry_multiplier = 0.0f;
    const double seed = num(req, "seed", -1);
    sp.seed = (seed >= 0 && seed < 4294967295.0) ? (uint32_t) seed : LLAMA_DEFAULT_SEED;   // default: random

    if (req.contains("stop")) {
        const auto & st = req["stop"];
        if (st.is_string()) a.stops.push_back(st.get<std::string>());
        else if (st.is_array()) for (const auto & s : st) if (s.is_string() && !s.get<std::string>().empty()) a.stops.push_back(s.get<std::string>());
    }
    a.max_tokens = (int) num(req, "max_tokens", num(req, "n_predict", -1));
    if (req.contains("cache_prompt") && req["cache_prompt"].is_boolean()) a.cache_prompt = req["cache_prompt"].get<bool>();

    bool grammar_failed = false;
    std::string timings = run(a, sink, grammar_failed);
    if (grammar_failed) {
        log_line(GGML_LOG_LEVEL_WARN, "the JSON grammar could not be used with this model: answering without it");
        Attempt b = a;
        b.json_object = false;
        b.json_schema.clear();
        bool again = false;
        timings = run(b, sink, again);
    }
    return timings;
}

std::string Engine::run(const Attempt & a, Sink & sink, bool & grammar_failed) {
    grammar_failed = false;
    const llama_vocab * vocab = llama_model_get_vocab(model_);

    // the model's own chat template
    common_chat_templates_inputs in;
    in.messages              = a.messages;
    in.use_jinja             = true;
    in.add_generation_prompt = true;
    in.enable_thinking       = a.enable_thinking;
    in.chat_template_kwargs  = a.kwargs;
    // json_object is NOT handed to the template: its grammar would also allow a ```json fence
    // around the answer (llama-server takes that off again when it parses the answer, but the
    // pieces here go out as they come). The prompt also stays the same with or without JSON,
    // so the memory of the last call is reused either way.

    std::unique_ptr<common_chat_session> session;
    try {
        session.reset(new common_chat_session(tmpls_, vocab, in));
    } catch (const std::exception & e) {
        log_line(GGML_LOG_LEVEL_ERROR, std::string("chat template failed: ") + e.what());
        throw EngineError("This model's chat template could not write the conversation");
    }
    const std::string prompt = session->prompt().str();

    // the prompt as tokens (as llama-server does: special tokens of the template are read as such)
    std::vector<llama_token> tokens = common_tokenize(vocab, prompt, true, true);
    if (tokens.empty()) throw EngineError("The conversation is empty");
    // room for the prompt and the whole answer: a bigger context when this one is too small
    grow_for((int) tokens.size() + (a.max_tokens > 0 ? a.max_tokens : 1024));
    const int n_ctx = (int) llama_n_ctx(ctx_);

    common_params_sampling sp = a.sampling;
    sp.penalty_last_n     = a.repeat_last_n < 0 ? n_ctx : a.repeat_last_n;
    sp.dry_penalty_last_n = a.dry_last_n < 0 ? n_ctx : a.dry_last_n;
    session->apply_sampling(sp);
    if (a.json_object) {
        // the answer is exactly one JSON value of the schema (an object), nothing around it
        try {
            sp.grammar      = common_grammar(COMMON_GRAMMAR_TYPE_USER, json_schema_to_grammar(common_json::parse(a.json_schema)));
            sp.grammar_lazy = false;
            sp.grammar_triggers.clear();
        } catch (const std::exception & e) {
            log_line(GGML_LOG_LEVEL_WARN, std::string("JSON grammar: ") + e.what());
            grammar_failed = true;
            return "";
        }
    }
    std::vector<std::string> stops = a.stops;
    for (const auto & s : session->additional_stops()) if (!s.empty()) stops.push_back(s);

    common_sampler_ptr smpl;
    try {
        smpl.reset(common_sampler_init(model_, sp));
    } catch (const std::exception & e) {
        log_line(GGML_LOG_LEVEL_WARN, std::string("sampler: ") + e.what());
        smpl.reset();
    }
    if (!smpl) {
        if (a.json_object) { grammar_failed = true; return ""; }
        throw EngineError("The answer settings could not be used with this model");
    }

    if ((int) tokens.size() >= n_ctx) {
        throw EngineError("The conversation is too long for this model's memory (" + std::to_string(tokens.size()) +
                          " pieces, room for " + std::to_string(n_ctx) + ")");
    }

    // as llama-server does: the sampler knows the whole prompt (not only the answer), so the
    // penalties and DRY also count what was said before in the conversation
    for (const llama_token t : tokens) common_sampler_accept(smpl.get(), t, false);

    // reuse the longest common start with what is already in memory; at least one token is read again
    llama_memory_t mem = llama_get_memory(ctx_);
    size_t n_keep = 0;
    if (a.cache_prompt) {
        while (n_keep < cache_.size() && n_keep < tokens.size() && cache_[n_keep] == tokens[n_keep]) ++n_keep;
        if (n_keep == tokens.size()) --n_keep;
    }
    if (n_keep < cache_.size()) {
        if (!llama_memory_seq_rm(mem, 0, (llama_pos) n_keep, -1)) {
            llama_memory_clear(mem, true);       // this model's memory can't be cut: start over
            n_keep = 0;
        }
        cache_.resize(n_keep);
    }
    const int total  = (int) tokens.size();
    const int cached = (int) n_keep;

    // read the rest of the prompt in batches
    auto t_prompt = std::chrono::steady_clock::now();
    common_batch batch(ctx_);
    sink.progress(cached, total, cached);
    bool stopped = false;
    for (int i = cached; i < total; i += N_BATCH) {
        if (sink.stop_requested()) { stopped = true; break; }
        const int n = std::min(N_BATCH, total - i);
        batch.clear();
        for (int k = 0; k < n; ++k) batch.add(tokens[i + k], (llama_pos) (i + k), 0, i + k == total - 1);
        const int rc = llama_process(ctx_, LLAMA_PROCESS_TYPE_DECODE, batch.get());
        if (rc != 0) {
            llama_memory_clear(mem, true);
            cache_.clear();
            if (rc == 1) throw EngineError("The conversation is too long for this model's memory");
            throw EngineError("The model could not read the conversation");
        }
        cache_.insert(cache_.end(), tokens.begin() + i, tokens.begin() + i + n);
        sink.progress(i + n, total, cached);
    }
    const double prompt_ms = ms_since(t_prompt);
    const int prompt_n = (int) cache_.size() - cached;

    // the answer, token by token
    auto t_gen = std::chrono::steady_clock::now();
    std::string text;          // everything generated so far
    size_t sent = 0;           // how much of it went to the sink
    int predicted = 0;
    bool any_sent = false;
    auto emit_upto = [&](size_t end) {
        const size_t whole = utf8_whole_end(text, sent, end);
        if (whole > sent) {
            sink.delta(text.substr(sent, whole - sent));
            sent = whole;
            any_sent = true;
        }
    };

    bool done = stopped;
    while (!done) {
        if (sink.stop_requested()) break;
        llama_token tok;
        try {
            tok = common_sampler_sample(smpl.get(), ctx_, -1);
            common_sampler_accept(smpl.get(), tok, true);
        } catch (const std::exception & e) {
            log_line(GGML_LOG_LEVEL_WARN, std::string("sampling failed: ") + e.what());
            if (a.json_object && !any_sent) { grammar_failed = true; return ""; }
            break;
        }
        if (llama_vocab_is_eog(vocab, tok)) break;
        ++predicted;

        text += common_token_to_piece(vocab, tok, false);
        const size_t at = find_stop(text, sent, stops);
        if (at != std::string::npos) {
            text.resize(at);
            break;
        }
        emit_upto(text.size() - stop_hold_back(text, sent, stops));

        if (a.max_tokens > 0 && predicted >= a.max_tokens) break;
        if ((int) cache_.size() >= n_ctx) break;           // the context is full
        batch.clear();
        batch.add(tok, (llama_pos) cache_.size(), 0, true);
        const int rc = llama_process(ctx_, LLAMA_PROCESS_TYPE_DECODE, batch.get());
        if (rc != 0) {
            if (rc != 1) {
                llama_memory_clear(mem, true);
                cache_.clear();
            }
            break;
        }
        cache_.push_back(tok);
    }
    // what was held back for a stop word that never came (a character cut in half at the very end is dropped)
    emit_upto(text.size());
    const double gen_ms = ms_since(t_gen);

    json t;
    t["prompt_n"] = prompt_n;
    t["prompt_ms"] = prompt_ms;
    t["prompt_per_second"] = prompt_ms > 0 ? prompt_n * 1000.0 / prompt_ms : 0.0;
    t["predicted_n"] = predicted;
    t["predicted_ms"] = gen_ms;
    t["predicted_per_second"] = gen_ms > 0 ? predicted * 1000.0 / gen_ms : 0.0;
    t["cache_n"] = cached;
    return t.dump();
}

}  // namespace indi
