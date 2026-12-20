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

    /** The context a model starts with; it grows once to {@link #MAX_CTX} for a longer talk. */
    static final int N_CTX = MemoryRules.N_CTX;
    static final int MAX_CTX = MemoryRules.MAX_CTX;

    /** The engine, as the runner needs it. Every method is called on the engine thread only. */
    interface Engine {
        String load(String path, int nCtx, int maxCtx, int kvBudgetMb) throws IOException;

        /** Where it runs now (it changes when the context grows); "" when nothing is loaded. */
        String how();

        /** {the cache, the working buffers} in MB. */
        int[] memoryMb();

        void unload();

        boolean loaded();

        String loadedPath();

        String chat(String requestJson, LlmEngine.Sink sink, AtomicBoolean stop) throws IOException;
    }

    /**
     * The phone's memory, as the runner needs it before a load (engine thread): the cache budget
     * now, and whether there is room at all ({@link MemoryRules#loadRefusal}).
     */
    interface Memory {
        int kvBudgetMb();

        /** Why the model must not be loaded now (the player's words), or null. */
        default String refuseLoad(long fileBytes, int lastKvMb, int lastWorkMb) {
            return null;
        }
    }

    /** A load refused because the phone has no room for the model now. */
    static final class NoRoom extends IOException {
        NoRoom(String words) {
            super(words);
        }
    }

    /** Where the runner's news go. Any thread. */
    interface Out {
        /** One {"type":"llm",…} event for the page. */
        void event(JSONObject detail);

        /** Something in llmState() changed. */
        void changed();

        /** A step for the app's trail (the 📋 error log after a restart). Any thread. */
        default void note(String what) {
        }
    }

    /** The chat that runs now. */
    private static final class Chat {
        final int id;
        final AtomicBoolean stop = new AtomicBoolean();
        volatile boolean forMemory;             // stopped because the phone ran short of memory

        Chat(int id) {
            this.id = id;
        }
    }

    private final Engine engine;
    private final Out out;
    private final Executor engineThread;
    private final Memory memory;
    private final Object lock = new Object();
    private volatile int lastKvMb;                  // the last load's sizes: what the next one will need
    private volatile int lastWorkMb;

    private Chat current;                           // guarded by lock
    private volatile String loadedId = "";
    private volatile String how = "";
    private volatile boolean loading;
    private volatile String speed = "";
    private volatile String loadError = "";
    private volatile int kvMb;
    private volatile int workMb;

    ChatRunner(Engine engine, Out out, Executor engineThread) {
        this(engine, out, engineThread, 0);
    }

    /** @param kvBudgetMb the most the conversation's memory may take ({@link MemoryRules#kvBudgetMb}); 0: no limit */
    ChatRunner(Engine engine, Out out, Executor engineThread, int kvBudgetMb) {
        this(engine, out, engineThread, () -> kvBudgetMb);
    }

    /** @param memory the cache budget and the room check before each load */
    ChatRunner(Engine engine, Out out, Executor engineThread, Memory memory) {
        this.engine = engine;
        this.out = out;
        this.engineThread = engineThread;
        this.memory = memory;
    }

    /** The model is loaded or being loaded (any thread). */
    boolean held() {
        return loading || !loadedId.isEmpty();
    }

    /** The context's own memory in MB besides the model file: {cache, working buffers}; zeros when unloaded. Any thread. */
    int[] memoryMb() {
        return new int[] {kvMb, workMb};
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

    /**
     * The phone is about to run out of memory while an answer is written: it is stopped and ends
     * with the error {@link ModelRules#WORDS_MEMORY} (not "done": what it wrote so far is not a
     * whole answer). Nothing happens when no answer is being written.
     */
    void stopForMemory() {
        synchronized (lock) {
            if (current != null) {
                current.forMemory = true;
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
        boolean noRoom = false;
        try {
            if (!engine.loaded() || !modelPath.equals(engine.loadedPath())) {
                send(chat.id, "load-start");
                String where = ensureLoaded(modelId, modelPath);
                send(chat.id, "load", "how", where);
            }
            if (chat.stop.get()) {
                timings = "{}";
            } else {
                out.note("model: answer started");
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
        } catch (NoRoom e) {
            error = e.getMessage();
            noRoom = true;
        } catch (IOException e) {
            error = ModelRules.engineWords(e.getMessage());
        } catch (RuntimeException | Error e) {
            // Whatever went wrong, the page must hear the end of this chat.
            error = ModelRules.WORDS_ENGINE;
        }
        if (chat.forMemory) {
            error = ModelRules.WORDS_MEMORY;
        }
        afterChat();
        out.note("model: answer " + (error == null ? "finished" : "ended with an error: " + error)
                + (kvMb > 0 ? " (its memory " + kvMb + " + " + workMb + " MB)" : ""));
        finish(chat, timings, error, noRoom);
    }

    /** Ends the chat: first it is no longer busy, then the page hears "done" or "error". */
    private void finish(Chat chat, String timings, String error) {
        finish(chat, timings, error, false);
    }

    /** @param noRoom the model was not loaded for lack of memory: the page shows the words ("memory": true) */
    private void finish(Chat chat, String timings, String error, boolean noRoom) {
        synchronized (lock) {
            if (current == chat) {
                current = null;
            }
        }
        if (error != null && noRoom) {
            send(chat.id, "error", "message", error, "memory", true);
        } else if (error != null) {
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
        // 📉 room for it? (Loading it with too little closed the game's page on a 10.8 GB phone)
        String noRoom;
        try {
            noRoom = memory.refuseLoad(new File(modelPath).length(), lastKvMb, lastWorkMb);
        } catch (RuntimeException e) {
            noRoom = null;
        }
        if (noRoom != null) {
            loadError = noRoom;
            out.note("model: not loaded: " + noRoom);
            out.changed();
            throw new NoRoom(noRoom);
        }
        int budget;
        try {
            budget = memory.kvBudgetMb();
        } catch (RuntimeException e) {
            budget = 560;
        }
        loading = true;
        loadedId = "";
        how = "";
        out.changed();
        out.note("model: loading (cache budget " + budget + " MB)");
        try {
            String where = engine.load(modelPath, N_CTX, MAX_CTX, budget);
            how = where == null ? "" : where;
            loadedId = modelId;
            loadError = "";
            sizes();
            out.note("model: loaded · " + how);
            return how;
        } catch (IOException e) {
            loadError = ModelRules.engineWords(e.getMessage());
            out.note("model: could not load: " + loadError);
            throw new IOException(loadError, e);
        } catch (RuntimeException | Error e) {
            loadError = ModelRules.WORDS_ENGINE;
            throw e;
        } finally {
            loading = false;
            out.changed();
        }
    }

    /**
     * After an answer (engine thread): the context may have grown (new words and sizes), or the
     * engine may have let the model go (not even its old context could be made again).
     */
    private void afterChat() {
        try {
            if (!engine.loaded()) {
                if (!loadedId.isEmpty()) {
                    loadedId = "";
                    how = "";
                    kvMb = workMb = 0;
                }
                return;
            }
            String h = engine.how();
            if (h != null && !h.isEmpty()) {
                how = h;
            }
            sizes();
        } catch (RuntimeException | Error ignored) {
            // the numbers stay as they were
        }
    }

    private void sizes() {
        int[] m = engine.memoryMb();
        kvMb = m != null && m.length > 0 ? m[0] : 0;
        workMb = m != null && m.length > 1 ? m[1] : 0;
        if (kvMb > 0) {
            lastKvMb = kvMb;
            lastWorkMb = workMb;
        }
    }

    private void unloadNow() {
        try {
            engine.unload();
        } finally {
            boolean was = !loadedId.isEmpty();
            loadedId = "";
            how = "";
            kvMb = workMb = 0;
            if (was) {
                out.note("model: let go (unloaded)");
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
