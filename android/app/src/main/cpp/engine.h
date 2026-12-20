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

// The phone's fast cores: the cores of the fastest clusters (by cpuinfo_max_freq) until at
// least half of all cores are counted, at most 8; without that information max(2, n / 2).
int fast_core_count();

class Engine {
  public:
    Engine();
    ~Engine();
    Engine(const Engine &) = delete;
    Engine & operator=(const Engine &) = delete;

    // Loads the GGUF file (mmap, no mlock) and makes its context with room for n_ctx tokens
    // (<= 0: 6144). Unloads anything loaded before. Returns where it runs, e.g. "CPU, 6 cores".
    std::string load(const std::string & path, int n_ctx);
    void unload();
    bool loaded() const { return model_ != nullptr; }
    const std::string & loaded_path() const { return path_; }
    int n_ctx() const;
    int n_threads() const { return n_threads_; }

    // Answers one llama-server style chat request (see LlmEngine.java). Returns the timings
    // as JSON. A stopped answer returns normally.
    std::string chat(const std::string & request_json, Sink & sink);

    // For tests: the tokens kept from the last call (the start of the next prompt can reuse them).
    size_t cached_tokens() const { return cache_.size(); }

  private:
    struct Attempt;
    std::string run(const Attempt & a, Sink & sink, bool & grammar_failed);

    llama_model *           model_ = nullptr;
    llama_context *         ctx_   = nullptr;
    common_chat_templates * tmpls_ = nullptr;
    std::string             path_;
    int                     n_threads_ = 2;
    std::vector<int>        cache_;   // the tokens now in the context's memory, in order
};

}  // namespace indi
