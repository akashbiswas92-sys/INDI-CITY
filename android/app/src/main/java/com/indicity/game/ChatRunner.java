package com.indicity.game;

import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * The rules of talking to the engine, apart from Android so the unit tests run them on any
 * computer. {@link Llm} gives it the real engine, its one engine thread and the page's events.
 *
 * - One chat at a time: a second one while the first runs is answered at once with the error
 *   "busy".
 * - Every chat ends with exactly one "done" or "error" event, also when it was stopped ("done"),
 *   when the model could not be loaded, or when the engine failed in any way.
 * - A chat loads the active model first when it is not the loaded one ("load-start", then
 *   "load" with where it runs).
 * - Everything the engine does runs on the one engine thread, in the order it was asked.
 *
 * The commands ({@link #chat}, {@link #stop}, {@link #load}, {@link #unload}, …) are called on the
 * main thread; the fields the page reads ({@link #engineState()}) may be read on any thread.
 */
final class ChatRunner {

    /** The game's context size (CTX in the game). */
    static final int N_CTX = 6144;

    /** The engine, as the runner needs it. Every method is called on the engine thread only. */
    interface Engine {
        String load(String path, int nCtx) throws IOException;

        void unload();

        boolean loaded();

        String loadedPath();

        String chat(String requestJson, LlmEngine.Sink sink, AtomicBoolean stop) throws IOException;
    }

    /** Where the runner's news go. Any thread. */
    interface Out {
        /** One {"type":"llm",…} event for the page. */
        void event(JSONObject detail);

        /** Something in llmState() changed. */
        void changed();
    }

    /** The chat that runs now. */
    private static final class Chat {
        final int id;
        final AtomicBoolean stop = new AtomicBoolean();

        Chat(int id) {
            this.id = id;
        }
    }

    private final Engine engine;
    private final Out out;
    private final Executor engineThread;
    private final Object lock = new Object();

    private Chat current;                           // guarded by lock
    private volatile String loadedId = "";
    private volatile String how = "";
    private volatile boolean loading;
    private volatile String speed = "";
    private volatile String loadError = "";

    ChatRunner(Engine engine, Out out, Executor engineThread) {
        this.engine = engine;
        this.out = out;
        this.engineThread = engineThread;
    }

    /** What the page reads about the engine (any thread). */
    ModelState.Engine engineState() {
        boolean busy;
        synchronized (lock) {
            busy = current != null;
        }
        return new ModelState.Engine(loadedId, loading, how, busy, speed, loadError);
    }

    boolean busy() {
        synchronized (lock) {
            return current != null;
        }
    }

    // ================================================================ commands (main thread)

    /**
     * Starts a chat. {@code modelId}/{@code modelPath} are the active model (null when there is
     * none); {@code problem} is a reason to refuse it at once (the engine does not run here), or null.
     */
    void chat(int id, String requestJson, String modelId, String modelPath, String problem) {
        final Chat chat;
        synchronized (lock) {
            if (current != null) {
                send(id, "error", "message", ModelRules.WORDS_BUSY);
                return;
            }
            String why = problem != null ? problem : ModelRules.requestProblem(requestJson);
            if (why == null && (modelId == null || modelPath == null)) {
                why = ModelRules.WORDS_NO_MODEL;
            }
            if (why != null) {
                send(id, "error", "message", why);
                return;
            }
            chat = new Chat(id);
            current = chat;
        }
        out.changed();
        try {
            engineThread.execute(() -> run(chat, requestJson, modelId, modelPath));
        } catch (RejectedExecutionException e) {
            finish(chat, null, ModelRules.WORDS_ENGINE);
        }
    }

    /** Stops the chat {@code id} if it is the one that runs (it then ends with "done"). */
    void stop(int id) {
        synchronized (lock) {
            if (current != null && current.id == id) {
                current.stop.set(true);
            }
        }
    }

    /** Stops whatever chat runs. */
    void stopAny() {
        synchronized (lock) {
            if (current != null) {
                current.stop.set(true);
            }
        }
    }

    /** Loads the model in the background (nothing happens when it is loaded already). */
    void load(String modelId, String modelPath, String problem) {
        if (problem != null || modelId == null || modelPath == null) {
            loadError = problem != null ? problem : ModelRules.WORDS_NO_MODEL;
            out.changed();
            return;
        }
        onEngine(() -> {
            try {
                ensureLoaded(modelId, modelPath);
            } catch (IOException e) {
                // the words are in loadError
            } catch (RuntimeException | Error e) {
                loadError = ModelRules.WORDS_ENGINE;
                out.changed();
            }
        });
    }

    /** Unloads the model after what the engine is doing now. */
    void unload() {
        onEngine(this::unloadNow);
    }

    /**
     * After what the engine is doing now: unloads the model if it is the file {@code path}, then
     * runs {@code after} (on the engine thread, or at once when the engine thread has ended).
     */
    void unloadIf(String path, Runnable after) {
        Runnable r = () -> {
            try {
                if (path != null && engine.loaded() && path.equals(engine.loadedPath())) {
                    unloadNow();
                }
            } catch (RuntimeException | Error ignored) {
                // the file is deleted all the same
            }
            after.run();
        };
        try {
            engineThread.execute(r);
        } catch (RejectedExecutionException e) {
            after.run();
        }
    }

    // ================================================================ the engine thread

    private void run(Chat chat, String requestJson, String modelId, String modelPath) {
        String timings = null;
        String error = null;
        try {
            if (!engine.loaded() || !modelPath.equals(engine.loadedPath())) {
                send(chat.id, "load-start");
                String where = ensureLoaded(modelId, modelPath);
                send(chat.id, "load", "how", where);
            }
            if (chat.stop.get()) {
                timings = "{}";
            } else {
                timings = engine.chat(requestJson, new LlmEngine.Sink() {
                    @Override
                    public void progress(int processed, int total, int cached) {
                        send(chat.id, "progress", "processed", processed, "total", total, "cached", cached);
                    }

                    @Override
                    public void delta(String text) {
                        if (text != null && !text.isEmpty()) {
                            send(chat.id, "delta", "text", text);
                        }
                    }
                }, chat.stop);
            }
        } catch (IOException e) {
            error = ModelRules.engineWords(e.getMessage());
        } catch (RuntimeException | Error e) {
            // Whatever went wrong, the page must hear the end of this chat.
            error = ModelRules.WORDS_ENGINE;
        }
        finish(chat, timings, error);
    }

    /** Ends the chat: first it is no longer busy, then the page hears "done" or "error". */
    private void finish(Chat chat, String timings, String error) {
        synchronized (lock) {
            if (current == chat) {
                current = null;
            }
        }
        if (error != null) {
            send(chat.id, "error", "message", error);
        } else {
            Object t = ModelState.speedJson(timings);
            JSONObject done = t instanceof JSONObject ? (JSONObject) t : new JSONObject();
            if (done.optInt("predicted_n", 0) > 1) {
                speed = done.toString();        // a real answer's (a read-ahead writes one token: its numbers say little)
            }
            send(chat.id, "done", "timings", done);
        }
        out.changed();
    }

    /** Loads the model unless it is loaded. Engine thread. @return where it runs */
    private String ensureLoaded(String modelId, String modelPath) throws IOException {
        if (engine.loaded() && modelPath.equals(engine.loadedPath())) {
            return how;
        }
        if (!new File(modelPath).isFile()) {
            loadError = ModelRules.WORDS_MISSING;
            out.changed();
            throw new IOException(ModelRules.WORDS_MISSING);
        }
        loading = true;
        loadedId = "";
        how = "";
        out.changed();
        try {
            String where = engine.load(modelPath, N_CTX);
            how = where == null ? "" : where;
            loadedId = modelId;
            loadError = "";
            return how;
        } catch (IOException e) {
            loadError = ModelRules.engineWords(e.getMessage());
            throw new IOException(loadError, e);
        } catch (RuntimeException | Error e) {
            loadError = ModelRules.WORDS_ENGINE;
            throw e;
        } finally {
            loading = false;
            out.changed();
        }
    }

    private void unloadNow() {
        try {
            engine.unload();
        } finally {
            boolean was = !loadedId.isEmpty();
            loadedId = "";
            how = "";
            if (was) {
                out.changed();
            }
        }
    }

    private void onEngine(Runnable r) {
        try {
            engineThread.execute(r);
        } catch (RejectedExecutionException ignored) {
            // the engine thread has ended (the app is closing)
        }
    }

    /** Sends {"type":"llm","id":id,"ev":ev, …}. */
    private void send(int id, String ev, Object... more) {
        Object[] all = new Object[4 + more.length];
        all[0] = "id";
        all[1] = id;
        all[2] = "ev";
        all[3] = ev;
        System.arraycopy(more, 0, all, 4, more.length);
        out.event(PageEvents.detail("llm", all));
    }
}
