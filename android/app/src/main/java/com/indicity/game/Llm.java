package com.indicity.game;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 🧩 The player's own model, run by the native engine ({@link LlmEngine}, llama.cpp) in the app's
 * own process: what {@code window.IndiApp.llm…} reaches.
 *
 * - The models themselves are kept by {@link ModelStore}; downloads and copies run there, guarded
 *   by {@link ModelService}.
 * - The engine has ONE thread, owned by this class: loading, answering and unloading all run on
 *   it, one after the other, in the order they were asked ({@link ChatRunner} has the rules).
 * - The page hears {"type":"llm-store"} when anything in llmState() changed, and
 *   {"type":"llm","id":…,"ev":"load-start"|"load"|"progress"|"delta"|"done"|"error",…} for a chat.
 *
 * The engine only writes text for the request it is handed: the child-safety checks stay in the
 * game, above every AI.
 *
 * Request codes 300 to 399 (startActivityForResult and requestPermissions) belong to this class.
 * The commands are called on the main thread; {@link #available()} and {@link #stateJson()} on the
 * bridge's thread.
 */
final class Llm implements Bridge.Llm {

    private static final String TAG = MainActivity.TAG;

    /** startActivityForResult: the system file picker. */
    static final int REQUEST_PICK = 300;
    /** requestPermissions: notifications (Android 13+), asked once. */
    static final int REQUEST_NOTIFY = 301;

    private static final String PREFS = "models";
    private static final String KEY_ASKED_NOTIFY = "askedNotify";
    /** Room for llama.cpp's own recursion (chat templates) on the engine thread. */
    private static final long ENGINE_STACK = 16L * 1024 * 1024;

    private final Activity activity;
    private final Context app;
    private final PageEvents events;
    private final ModelStore store;
    private final ExecutorService engineThread;
    private final ChatRunner runner;
    private final Runnable storeListener;
    private volatile Boolean available;         // null until the engine was asked
    private boolean destroyed;

    Llm(Activity activity, PageEvents events) {
        this.activity = activity;
        this.app = activity.getApplicationContext();
        this.events = events;
        this.store = ModelStore.get(app);
        this.engineThread = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(null, r, "llm-engine", ENGINE_STACK);
            t.setDaemon(true);
            return t;
        });
        this.runner = new ChatRunner(new RealEngine(app), new ChatRunner.Out() {
            @Override
            public void event(JSONObject detail) {
                events.send(detail);
            }

            @Override
            public void changed() {
                storeChanged();
            }
        }, engineThread);
        this.storeListener = this::storeChanged;
        store.addListener(storeListener);
        // Ask once in the background whether the engine runs here, so info() answers at once later.
        engineThread.execute(this::available);
    }

    // ================================================================ Bridge.Llm (bridge thread)

    @Override
    public boolean available() {
        Boolean a = available;
        if (a == null) {
            boolean yes;
            try {
                yes = LlmEngine.available(app);
            } catch (RuntimeException | LinkageError e) {
                Log.w(TAG, "the model engine cannot run here", e);
                yes = false;
            }
            available = a = yes;
        }
        return a;
    }

    @Override
    public String stateJson() {
        ModelStore.Snapshot s = store.snapshot();
        return ModelState.json(s.index, s.task, runner.engineState(), store.free(), store.used());
    }

    // ================================================================ Bridge.Llm (main thread)

    @Override
    public void importFile() {
        if (destroyed) {
            return;
        }
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*");
        try {
            activity.startActivityForResult(pick, REQUEST_PICK);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(activity, R.string.no_file_app, Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void download(String url) {
        if (destroyed) {
            return;
        }
        if (store.download(url)) {
            ModelService.start(app);
            askForNotificationsOnce();
        }
    }

    @Override
    public void cancelTask() {
        store.cancelTask();
    }

    @Override
    public void remove(String id) {
        ModelState.Model m = store.forget(id);
        if (m == null) {
            return;
        }
        File f = store.fileOf(m);
        // After whatever the engine does now: let go of the file if it is the loaded one, then delete it.
        runner.unloadIf(f.getAbsolutePath(), () -> store.deleteFile(m));
    }

    @Override
    public void use(String id) {
        store.use(id);
    }

    @Override
    public void load() {
        ModelState.Model m = store.active();
        runner.load(m == null ? null : m.id, m == null ? null : store.fileOf(m).getAbsolutePath(), engineProblem());
    }

    @Override
    public void unload() {
        runner.unload();
    }

    @Override
    public void chat(int id, String requestJson) {
        ModelState.Model m = store.active();
        runner.chat(id, requestJson, m == null ? null : m.id,
                m == null ? null : store.fileOf(m).getAbsolutePath(), destroyed ? ModelRules.WORDS_ENGINE : engineProblem());
    }

    @Override
    public void stop(int id) {
        runner.stop(id);
    }

    // ================================================================ called by MainActivity

    /** Results of activities this class started (request codes 300 to 399). */
    void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQUEST_PICK || destroyed) {
            return;
        }
        Uri uri = resultCode == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (uri == null) {
            storeChanged();                 // nothing chosen: the page may stop waiting
            return;
        }
        if (store.importFrom(uri)) {
            ModelService.start(app);
            askForNotificationsOnce();
        }
    }

    /**
     * Android is short of memory: the model is unloaded (after the answer being written, or at
     * once with {@code stopChat}). It loads again for the next answer.
     */
    void onLowMemory(boolean stopChat) {
        if (stopChat) {
            runner.stopAny();
        }
        runner.unload();
    }

    /** The Activity is going away: stop the answer, free the engine, end its thread. Downloads go on. */
    void onDestroy() {
        if (destroyed) {
            return;
        }
        destroyed = true;
        store.removeListener(storeListener);
        runner.stopAny();
        runner.unload();
        engineThread.shutdown();
    }

    // ================================================================ helpers

    /**
     * Words when the engine cannot run here; null when it can, or while that is not known yet (the
     * first answer is being worked out on the engine thread: the main thread does not wait for it,
     * and a load then says itself that the engine does not work).
     */
    private String engineProblem() {
        Boolean a = available;
        return a == null || a ? null : ModelRules.WORDS_NO_ENGINE;
    }

    private void storeChanged() {
        events.send("llm-store");
    }

    /** Android 13+: the download's notification needs the player's yes. Asked once, ever. */
    private void askForNotificationsOnce() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return;
        }
        if (activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            return;
        }
        SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.getBoolean(KEY_ASKED_NOTIFY, false)) {
            return;
        }
        prefs.edit().putBoolean(KEY_ASKED_NOTIFY, true).apply();
        // The answer changes nothing: without it the download runs all the same, only unseen.
        activity.requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQUEST_NOTIFY);
    }

    /** The real engine, made on the engine thread the first time it is needed. */
    private static final class RealEngine implements ChatRunner.Engine {
        private final Context context;
        private LlmEngine engine;

        RealEngine(Context context) {
            this.context = context;
        }

        private LlmEngine engine() {
            if (engine == null) {
                engine = new LlmEngine(context);
            }
            return engine;
        }

        @Override
        public String load(String path, int nCtx) throws IOException {
            return engine().load(path, nCtx);
        }

        @Override
        public void unload() {
            if (engine != null) {
                engine.unload();
            }
        }

        @Override
        public boolean loaded() {
            return engine != null && engine.loaded();
        }

        @Override
        public String loadedPath() {
            return engine == null ? null : engine.loadedPath();
        }

        @Override
        public String chat(String requestJson, LlmEngine.Sink sink, AtomicBoolean stop) throws IOException {
            return engine().chat(requestJson, sink, stop);
        }
    }
}
