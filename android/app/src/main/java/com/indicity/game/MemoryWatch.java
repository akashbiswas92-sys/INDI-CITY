package com.indicity.game;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Debug;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * 🧩 The foreground memory watchdog: while the app is on screen it reads the phone's free memory
 * every few seconds, and lets the model go BEFORE Android's low-memory killer closes the game's
 * page (newer Androids no longer warn an app in the foreground). The rules are in
 * {@link MemoryRules}. The model is never loaded again by this class: the next answer loads it.
 *
 * It also keeps the last reading for the game's 📋 error log (phone free memory, the app's own
 * memory, the model's cache): {@link #json()} answers at once from that, on any thread.
 */
final class MemoryWatch {

    private static final String TAG = MainActivity.TAG;
    /** How often, while the model is held. */
    private static final long EVERY_MS = 3000;
    /** How often otherwise (only for the error log's numbers). */
    private static final long IDLE_EVERY_MS = 10_000;
    /** How often a reading goes into the app's trail (with the app's PSS, which takes longer to read). */
    private static final long TRAIL_EVERY_MS = 15_000;

    /** What the watchdog needs of the model. Any thread. */
    interface Model {
        boolean held();

        boolean answering();

        /** {cache, working buffers} in MB. */
        int[] memoryMb();
    }

    /** Called on the main thread when the model should go. */
    interface Free {
        void free(boolean stopAnswer, long availMb, long lowMb, boolean again);
    }

    /** One reading. */
    static final class Reading {
        long avail = -1;
        long threshold = -1;
        long total = -1;
        boolean low;
        long appRss = -1;
        long appAnon = -1;
        long appFile = -1;
        boolean held;
        int kvMb;
        int workMb;
        int freed;
        long pss = -1;              // the app's PSS: in the trail's readings, and every reading while the model is held
        long nativeHeap = -1;

        JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("availMb", MemoryRules.mb(avail));
                o.put("lowMb", MemoryRules.mb(threshold));
                o.put("low", low);
                o.put("totalMb", MemoryRules.mb(total));
                o.put("appMb", MemoryRules.mb(appRss));
                o.put("appAnonMb", MemoryRules.mb(appAnon));
                o.put("appFileMb", MemoryRules.mb(appFile));
                o.put("model", held);
                o.put("kvMb", kvMb);
                o.put("workMb", workMb);
                o.put("freed", freed);
                if (pss >= 0) {
                    o.put("pssMb", MemoryRules.mb(pss));
                    o.put("nativeMb", MemoryRules.mb(nativeHeap));
                    o.put("game3dMb", MemoryRules.mb(MemoryRules.game3d(pss, nativeHeap)));
                    o.put("budgetMb", MemoryRules.mb(MemoryRules.pssBudget(total)));
                }
            } catch (JSONException ignored) {
                // cannot happen: fixed keys, plain values
            }
            return o;
        }
    }

    private final ActivityManager am;
    private final Model model;
    private final Free free;
    private final Handler main;
    private final MemoryRules.Repeats repeats = new MemoryRules.Repeats();
    private final long totalMem;
    private final Trail trail;
    private long trailAt = Long.MIN_VALUE;

    private HandlerThread thread;
    private Handler handler;
    private volatile String last = "";
    private boolean acted;              // freed, and the model is not gone yet: do not ask again (watch thread)
    private long actedAt;

    MemoryWatch(Context context, Model model, Free free, Handler main, Trail trail) {
        this.trail = trail;
        this.am = context.getSystemService(ActivityManager.class);
        this.model = model;
        this.free = free;
        this.main = main;
        long t = -1;
        try {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            if (am != null) {
                am.getMemoryInfo(mi);
                t = mi.totalMem;
            }
        } catch (RuntimeException e) {
            t = -1;
        }
        this.totalMem = t;
    }

    /** The phone's memory in bytes (-1 unknown). */
    long totalMem() {
        return totalMem;
    }

    /** Starts watching (main thread). Nothing happens when it runs already. */
    void start() {
        if (thread != null) {
            return;
        }
        thread = new HandlerThread("memory-watch");
        thread.start();
        handler = new Handler(thread.getLooper());
        handler.post(this::tick);
    }

    /** Stops watching (main thread): in the background Android's own warnings come again. */
    void stop() {
        HandlerThread t = thread;
        thread = null;
        handler = null;
        if (t != null) {
            t.quitSafely();
        }
    }

    /** The last reading as JSON text ("" before the first). Any thread, at once. */
    String json() {
        return last;
    }

    /** A reading right now. Any thread (a few milliseconds). */
    Reading read() {
        Reading r = new Reading();
        r.total = totalMem;
        try {
            if (am != null) {
                ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                am.getMemoryInfo(mi);
                r.avail = mi.availMem;
                r.threshold = mi.threshold;
                r.low = mi.lowMemory;
                r.total = mi.totalMem;
            }
        } catch (RuntimeException e) {
            r.avail = -1;
        }
        String status = readSmall("/proc/self/status");
        r.appRss = MemoryRules.procKb(status, "VmRSS");
        r.appAnon = MemoryRules.procKb(status, "RssAnon");
        r.appFile = MemoryRules.procKb(status, "RssFile");
        try {
            r.held = model.held();
            int[] m = model.memoryMb();
            r.kvMb = r.held && m != null && m.length > 0 ? m[0] : 0;
            r.workMb = r.held && m != null && m.length > 1 ? m[1] : 0;
        } catch (RuntimeException e) {
            r.held = false;
        }
        r.freed = repeats.count();
        return r;
    }

    private void tick() {
        Handler h = handler;
        if (h == null) {
            return;
        }
        Reading r = read();
        long t = SystemClock.elapsedRealtime();
        boolean trailNow = trail != null && (trailAt == Long.MIN_VALUE || t - trailAt >= TRAIL_EVERY_MS);
        if (r.held || trailNow) {
            readPss(r);                 // the app's own memory: the game's 3D lives in this process too
        }
        last = r.toJson().toString();
        if (trailNow) {
            trailAt = t;
            trail.add("memory", r.toJson());
        }
        boolean answering;
        try {
            answering = model.answering();
        } catch (RuntimeException e) {
            answering = false;
        }
        long now = SystemClock.elapsedRealtime();
        if (!r.held || now - actedAt > 30_000) {
            acted = false;              // gone (or loaded again since): watch it afresh
        }
        MemoryRules.Action a = MemoryRules.decide(r.avail, r.threshold, r.low, r.total, r.held, answering, r.pss);
        if (a != MemoryRules.Action.NONE && !acted) {
            acted = true;
            actedAt = now;
            boolean again = repeats.freed(now);
            boolean stopAnswer = a == MemoryRules.Action.STOP_AND_FREE;
            long availMb = MemoryRules.mb(r.avail);
            long lowMb = MemoryRules.mb(r.threshold);
            if (trail != null) {
                trail.add("short of memory: the model is let go" + (stopAnswer ? ", its answer stopped" : ""), r.toJson());
            }
            Log.w(TAG, "the phone is short of memory (" + availMb + " MB free, low mark " + lowMb
                    + " MB, app " + MemoryRules.mb(r.pss) + " MB of a budget of " + MemoryRules.mb(MemoryRules.pssBudget(r.total))
                    + " MB): the model is let go" + (stopAnswer ? ", its answer stopped" : ""));
            main.post(() -> free.free(stopAnswer, availMb, lowMb, again));
        }
        h.postDelayed(this::tick, r.held ? EVERY_MS : IDLE_EVERY_MS);
    }

    /** Adds the app's PSS and native heap to a reading (tens of milliseconds for a big app). Any thread. */
    static void readPss(Reading r) {
        try {
            r.pss = Debug.getPss() * 1024;
            r.nativeHeap = Debug.getNativeHeapAllocatedSize();
        } catch (RuntimeException e) {
            r.pss = -1;
        }
    }

    /** A reading with the app's PSS (for the model's load and the restart note). Any thread. */
    Reading readFull() {
        Reading r = read();
        readPss(r);
        return r;
    }

    /**
     * Before the model is loaded (engine thread): why not now, in the player's words, or null
     * ({@link MemoryRules#loadRefusal}). {@code kvMb}/{@code workMb}: the last load's sizes (0: not known yet).
     */
    String loadRefusal(long fileBytes, int kvMb, int workMb) {
        Reading r = readFull();
        String why = MemoryRules.loadRefusal(r.avail, r.threshold, r.total, r.pss, r.nativeHeap, fileBytes, kvMb, workMb);
        if (why != null && trail != null) {
            trail.add("model: not loaded, short of memory (needs about "
                    + MemoryRules.mb(MemoryRules.loadNeed(fileBytes, kvMb, workMb)) + " MB)", r.toJson());
        }
        return why;
    }

    /** The cache budget for a load now ({@link MemoryRules#kvBudgetMb(long, long)}). Any thread. */
    int kvBudgetMb() {
        Reading r = readFull();
        return MemoryRules.kvBudgetMb(r.total, r.pss);
    }

    /** A small /proc file as text ("" when it cannot be read). */
    static String readSmall(String path) {
        byte[] buf = new byte[8192];
        int n = 0;
        try (InputStream in = new FileInputStream(path)) {
            int r;
            while (n < buf.length && (r = in.read(buf, n, buf.length - n)) > 0) {
                n += r;
            }
        } catch (IOException | SecurityException e) {
            return "";
        }
        return new String(buf, 0, n, StandardCharsets.US_ASCII);
    }
}
