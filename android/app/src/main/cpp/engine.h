// The model engine of the app (Project Android, step 2): one GGUF model run by llama.cpp,
// asked llama-server style chat requests. Plain C++17 without JNI, so the same code is
// built into the app (jni_bridge.cpp) and into the host test (android/tools/llm_host_test).
//
// Threads: an Engine is used from one thread at a time (the app's engine thread).
// Errors: EngineError carries plain words that a player may read.
#pragma once

#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

struct llama_model;
struct llama_context;
struct common_chat_templates;

namespace indi {

struct EngineError : std::runtime_error {
    using std::runtime_error::runtime_error;
};

// What chat() reports while it works. Called on the thread that called chat().
struct Sink {
    virtual ~Sink() = default;
    // during prompt reading, after each batch: tokens read so far (cached ones included), all, cached
    virtual void progress(int processed, int total, int cached) = 0;
    // the next piece of the answer: whole UTF-8 characters only, never empty
    virtual void delta(const std::string & text) = 0;
    // asked between batches and between tokens: true ends the answer early (normally)
    virtual bool stop_requested() = 0;
};

// Where llama.cpp's log lines go: level 2 info, 3 warning, 4 error (as ggml_log_level).
using LogFn = std::function<void(int level, const std::string & line)>;

// Once per process, before anything else: sends the log to `log` (lines below INFO are
// dropped), loads the CPU backends from `backend_dir` (the app's native library folder;
// empty: the ones built in) and starts llama.cpp. Returns false when no backend works.
bool engine_init(const std::string & backend_dir, LogFn log);
// What engine_init() found, e.g. "CPU" (empty before it ran).
std::string engine_backends();
// The CPU library the loader chose and what it uses, e.g. "armv9.0_1 (dotprod i8mm sve sve2 fp16 repack openmp)".
std::string engine_cpu();

// How many threads read the prompt and write the answer, from each core's cpuinfo_max_freq
// (kHz, 0 = unknown) and the number of cores, at most 4 for both (as llama.cpp's own Android
// example: the game draws the city on the same cores at the same time):
//  - prompt: the cores of the fastest clusters until at least half of all cores are counted
//    (1 + 3 + 4: 4; 1 + 4 + 3 like the Snapdragon 8 Gen 2: 5, so 4; 2 + 6: 8, so 4);
//  - answer: the cores outside the slowest ("little") cluster, but at least 4 when the prompt
//    uses that many, never more than the prompt.
//  Without frequencies: max(2, n / 2), at most 4, for both.
struct CoreChoice { int prompt = 2; int answer = 2; };
// (on top: never more than n - 2 when there are more than 2 cores: the game keeps two)
// The conversation memory (KV cache): f16 K and V (fastest, most memory), q8_0 K + f16 V, or
// q8_0 K and V with flash attention (least memory, slowest on a CPU).
struct KvChoice { const char * name; bool k_q8; bool v_q8; bool flash; };
// The size of a model's cache per token: layers and the K and V numbers per layer and token
// (heads for K/V x their length).
struct KvShape { int n_layer = 0; int k_per_layer = 0; int v_per_layer = 0; };
// Bytes of the cache of `shape` with `c` for n_ctx tokens (q8_0: 34 bytes for 32 numbers).
long long kv_bytes(const KvShape & shape, const KvChoice & c, int n_ctx);
// The cache settings to try, in order: the fastest whose cache for n_ctx tokens fits in
// budget_bytes, then the smaller ones (when making it fails). No budget (<= 0) or an unknown
// shape: all three, fastest first. Nothing fits: the smallest only.
std::vector<KvChoice> choose_kv(const KvShape & shape, int n_ctx, long long budget_bytes);
CoreChoice choose_cores(const std::vector<long> & khz_per_core, int n_cores);
// choose_cores() for this device: the prompt's thread count.
int fast_core_count();

class Engine {
  public:
    Engine();
    ~Engine();
    Engine(const Engine &) = delete;
    Engine & operator=(const Engine &) = delete;

    // Loads the GGUF file (mmap, no mlock) and makes its context with room for n_ctx tokens
    // (<= 0: 4096). A conversation that needs more room makes the context bigger, once, up to
    // max_ctx tokens (<= n_ctx: never; both at most what the model was trained for). The cache
    // settings are the fastest whose cache for max_ctx tokens fits in kv_budget_mb (<= 0: no
    // limit). Unloads anything loaded before. Returns where it runs, e.g.
    // "CPU, 4 threads · … · cache q8_0 K + f16 V, 4096 · 343 MB".
    std::string load(const std::string & path, int n_ctx, int max_ctx = 0, int kv_budget_mb = 0);
    void unload();
    bool loaded() const { return model_ != nullptr; }
    const std::string & loaded_path() const { return path_; }
    int n_ctx() const;
    int n_threads() const { return n_threads_; }
    int n_threads_answer() const { return n_threads_answer_; }
    // Where it runs now, as load() returned it (it changes when the context grows); "" unloaded.
    const std::string & how() const { return how_; }
    // The memory the context holds besides the model file: the cache and llama.cpp's working
    // buffers, in MB (0 unloaded).
    int kv_mb() const { return kv_mb_; }
    int work_mb() const { return work_mb_; }

    // Answers one llama-server style chat request (see LlmEngine.java). Returns the timings
    // as JSON. A stopped answer returns normally.
    std::string chat(const std::string & request_json, Sink & sink);

    // For tests: the tokens kept from the last call (the start of the next prompt can reuse them).
    size_t cached_tokens() const { return cache_.size(); }

  private:
    struct Attempt;
    std::string run(const Attempt & a, Sink & sink, bool & grammar_failed);
    bool make_context(int n_ctx, const KvChoice & kv);
    void grow_for(int need);
    void describe();

    llama_model *           model_ = nullptr;
    llama_context *         ctx_   = nullptr;
    common_chat_templates * tmpls_ = nullptr;
    std::string             path_;
    int                     n_threads_ = 2;           // reading the prompt
    int                     n_threads_answer_ = 2;    // writing the answer
    std::vector<int>        cache_;   // the tokens now in the context's memory, in order
    int                     max_ctx_ = 0;
    KvChoice                kv_ = {"", false, false, false};
    KvShape                 shape_;
    std::string             how_;
    int                     kv_mb_ = 0;
    int                     work_mb_ = 0;
};

}  // namespace indi
