package com.indicity.game;

import android.content.Context;
import android.util.Log;

import java.io.IOException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 🧩 The native model engine: llama.cpp in the app's own process (libindi_llm.so, built from
 * app/src/main/cpp). One GGUF model at a time, asked llama-server style chat requests.
 *
 * Child safety: the engine only writes text for the request it is handed. The checks live in the
 * game (js/06k-brain.js), above every AI provider; nothing here filters, adds or changes words.
 *
 * Threads: every method except {@link #available} must be called from ONE thread, the caller's
 * engine thread (load and chat take long: never the main thread). None of them touch the UI.
 * The sink is called on that same thread, during {@link #chat}.
 *
 * Memory: the model file is read through mmap (never locked in memory); {@link #unload} gives
 * the memory back. The conversation's memory (the KV cache) is kept between calls, so the next
 * request that starts the same way (the game's world prompt) only reads its new part.
 */
public final class LlmEngine {

    private static final String TAG = "INDI_LLM";

    /** The context size used when load() is given 0 or less. */
    public static final int DEFAULT_CTX = 4096;

    private static final Object INIT_LOCK = new Object();
    private static Boolean usable;            // null: not tried yet

    private final Context app;
    private long handle;                      // the native engine, 0 when nothing is loaded
    private String path;

    /** What {@link #chat} reports. Called on the thread that called chat(). */
    public interface Sink {
        /** While the prompt is read, after each batch: tokens read so far (the cached ones included), all of them, the cached ones. */
        void progress(int processed, int total, int cached);

        /** The next piece of the answer: whole characters only, never empty. */
        void delta(String text);
    }

    public LlmEngine(Context ctx) {
        this.app = ctx.getApplicationContext() != null ? ctx.getApplicationContext() : ctx;
    }

    /**
     * True when the native libraries load on this phone (arm64-v8a, or x86_64 in debug builds)
     * and a CPU backend was found in them. Loads and starts the engine the first time; the answer
     * is kept. Any thread; never throws.
     */
    public static boolean available(Context ctx) {
        synchronized (INIT_LOCK) {
            if (usable != null) {
                return usable;
            }
            boolean ok = false;
            try {
                System.loadLibrary("indi_llm");
                String dir = ctx.getApplicationInfo().nativeLibraryDir;
                ok = nativeInit(dir == null ? "" : dir);
                if (!ok) {
                    Log.w(TAG, "the model engine found no CPU backend in " + dir);
                }
            } catch (Throwable t) {          // UnsatisfiedLinkError on a phone without our libraries
                Log.w(TAG, "the model engine cannot run on this phone: " + t);
                ok = false;
            }
            usable = ok;
            return ok;
        }
    }

    /** {@link #load(String, int, int, int)} with a context that never grows and no memory limit. */
    public String load(String path, int nCtx) throws IOException {
        return load(path, nCtx, 0, 0);
    }

    /**
     * Loads the GGUF model at {@code path} with room for {@code nCtx} tokens (0 or less: 4096;
     * never more than the model was trained for). A conversation that needs more room makes it
     * grow once, up to {@code maxCtx} (not more than nCtx: never). The conversation's memory (KV
     * cache) is the fastest kind whose size at maxCtx fits in {@code kvBudgetMb} (0 or less: no
     * limit). Unloads anything loaded before. Returns where it runs, in plain words, e.g.
     * "CPU, 4 threads · … · cache q8_0 K + f16 V, 4096 · 343 MB".
     *
     * @throws IOException with plain words, e.g. "Not enough memory for this model",
     *                     "This file is not a model the engine can read", "The model file is missing"
     */
    public String load(String path, int nCtx, int maxCtx, int kvBudgetMb) throws IOException {
        unload();
        if (path == null || path.isEmpty()) {
            throw new IOException("No model file was given");
        }
        if (!available(app)) {
            throw new IOException("The model engine does not work on this phone");
        }
        long h = nativeCreate();
        try {
            String how = nativeLoad(h, path, nCtx, maxCtx, kvBudgetMb);
            handle = h;
            this.path = path;
            return how;
        } catch (IOException | RuntimeException | Error e) {
            nativeDestroy(h);
            throw e;
        }
    }

    /** Frees the model and its memory. Nothing happens when nothing is loaded. */
    public void unload() {
        long h = handle;
        handle = 0;
        path = null;
        if (h != 0) {
            nativeDestroy(h);
        }
    }

    public boolean loaded() {
        return handle != 0;
    }

    /** Where it runs now, as load() said (it changes when the context grows); "" when unloaded. */
    public String how() {
        return handle == 0 ? "" : nativeHow(handle);
    }

    /** The context's own memory in MB besides the model file: {the cache, the working buffers}. */
    public int[] memoryMb() {
        int[] m = handle == 0 ? null : nativeMemory(handle);
        return m == null || m.length < 2 ? new int[] {0, 0} : m;
    }

    /** The file of the loaded model, or null. */
    public String loadedPath() {
        return path;
    }

    /**
     * Answers one llama-server style chat request:
     * {messages:[{role,content}], temperature, max_tokens, top_p?, top_k?, min_p?, repeat_penalty?,
     *  stop?:[…], response_format?:{type:"json_object"}, chat_template_kwargs?:{enable_thinking:false},
     *  cache_prompt?, seed?}.
     * Uses the model's own chat template; json_object makes the answer one JSON object (when the
     * model can't follow the JSON rules, it answers without them). It ends at the model's end of
     * turn, max_tokens, a stop word (not sent), the end of the context, or when {@code stop} is set
     * (checked between batches and between tokens): a stopped answer returns normally.
     *
     * @return the timings as JSON: {"prompt_n", "prompt_ms", "prompt_per_second", "predicted_n",
     *         "predicted_ms", "predicted_per_second", "cache_n"}
     * @throws IOException with plain words (no model loaded, a bad request, a conversation too
     *                     long for the context, …). An exception thrown by the sink ends the
     *                     answer and comes out of this method as it is.
     */
    public String chat(String requestJson, Sink sink, AtomicBoolean stop) throws IOException {
        if (handle == 0) {
            throw new IOException("No model is loaded");
        }
        if (requestJson == null) {
            throw new IOException("The request is empty");
        }
        return nativeChat(handle, requestJson, sink, stop);
    }

    // ---- libindi_llm.so (app/src/main/cpp/jni_bridge.cpp) ----

    private static native boolean nativeInit(String nativeLibraryDir);

    private static native long nativeCreate();

    private static native void nativeDestroy(long handle);

    private static native String nativeLoad(long handle, String path, int nCtx, int maxCtx, int kvBudgetMb)
            throws IOException;

    private static native String nativeHow(long handle);

    private static native int[] nativeMemory(long handle);

    private static native String nativeChat(long handle, String requestJson, Sink sink, AtomicBoolean stop)
            throws IOException;
}
