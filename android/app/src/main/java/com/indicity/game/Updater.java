package com.indicity.game;

import android.app.Activity;
import android.app.Application;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.storage.StorageManager;
import android.provider.Settings;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * The app's own updater, from GitHub Releases.
 *
 * - Asks {@link GameUrls#VERSION_JSON_URL} at start and when the app comes back to the front, at
 *   most every 6 hours (the time is kept on the phone), and whenever the page asks.
 * - On install(): downloads {@link GameUrls#APK_URL} into the app's cache folder, and refuses it
 *   when its SHA-256 is not the one in version.json, when it is not this app or not newer, or when
 *   it is signed by another key than the installed app. Then it hands the file to Android
 *   (a PackageInstaller session) and Android asks the player. Nothing is ever installed without
 *   the player saying yes in Android's own dialog.
 * - If the player has not allowed "Install unknown apps" for this app, that page of the settings
 *   is opened first, and the install goes on when they come back.
 *
 * Both addresses are constants; nothing from the page reaches the network, a file name or an
 * intent. Every request is https from the first address to the last redirect.
 *
 * Threads: the state machine lives on the main thread; the network and the files on one worker
 * thread, whose results come back to the main thread tagged with the job they belong to (a newer
 * job, or the end of the Activity, makes older results count for nothing). {@link #available()}
 * and {@link #stateJson()} read final or volatile fields only, so the bridge's thread may call them.
 *
 * Request codes 100 to 199 of startActivityForResult belong to this class.
 */
final class Updater implements Bridge.Updates {

    private static final String TAG = MainActivity.TAG;

    /** Only the real app updates itself: the published APK is this package (debug builds are ".debug"). */
    static final String RELEASE_PACKAGE = "com.indicity.game";

    private static final int REQUEST_UNKNOWN_APPS = 100;

    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;
    /** Room kept free next to the download, so the phone never runs out because of us. */
    private static final long SPARE_BYTES = 20L * 1024 * 1024;
    /** When Android stopped the app while the player was in the settings: go on if they come back soon. */
    private static final long SETTINGS_RETURN_MS = 10L * 60 * 1000;
    /** What version.json said is used for a download only this long; older news is asked again first. */
    private static final long FRESH_MS = 10L * 60 * 1000;
    /** Extra in the status broadcast: the random token of this run (see listen()). */
    private static final String EXTRA_TOKEN = "com.indicity.game.UPDATE_TOKEN";

    private static final String PREFS = "updater";
    private static final String KEY_LAST_SUCCESS = "lastCheckAt";
    private static final String KEY_LAST_INFO = "lastInfo";
    private static final String KEY_SETTINGS_AT = "settingsOpenedAt";

    private static final String DIR = "update";
    private static final String PART = "download.part";

    private final MainActivity activity;
    private final PageEvents events;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final SharedPreferences prefs;
    private final File dir;
    private final String statusAction;
    private final long installedCode;
    /** BuildConfig.SELF_UPDATE: the "update" capability. */
    private final boolean supported;
    /** Only the real app installs updates; a debug build (".debug") only asks GitHub. */
    private final boolean realApp;
    /** Random, made once per run: a status broadcast without it is not Android's answer to us. */
    private final String token;

    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "updater");
        t.setDaemon(true);
        return t;
    });

    /** What the page reads. Written on the main thread only. */
    private volatile UpdateState state = UpdateState.START;

    /** The current job; the worker stops a download when it is no longer the live one. */
    private int job;
    private volatile int liveJob;
    private long lastTry;                       // wall clock of the last check that was started
    private long infoAt;                        // uptime when GitHub last answered in this run (0 = not yet)

    // ---- the downloaded, checked APK (main thread) ----
    private File readyFile;
    private UpdateInfo readyInfo;
    private boolean handing;                    // the file is being copied into a session right now

    // ---- Android's question to the player (main thread; sessionId also read by the worker) ----
    private volatile int sessionId = -1;
    private Intent confirmIntent;
    private boolean confirmPending;             // Android's dialog is to be shown when the app is in front

    private boolean waitingForSettings;         // the "Install unknown apps" page is open
    private boolean goOnAfterRestart;           // Android stopped the app while that page was open
    private boolean resumed;
    private boolean destroyed;

    private BroadcastReceiver receiver;
    private Application.ActivityLifecycleCallbacks lifecycle;

    Updater(MainActivity activity, PageEvents events) {
        this.activity = activity;
        this.events = events;
        this.prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        this.dir = new File(activity.getCacheDir(), DIR);
        this.statusAction = activity.getPackageName() + ".UPDATE_STATUS";
        this.installedCode = BuildConfig.VERSION_CODE;
        this.supported = BuildConfig.SELF_UPDATE;
        this.realApp = RELEASE_PACKAGE.equals(activity.getPackageName());
        byte[] random = new byte[16];
        new SecureRandom().nextBytes(random);
        this.token = UpdateRules.hex(random);
        if (!supported) {
            return;
        }
        restore();
        listen();
        // Left over from an earlier run: a half download, an APK that was installed (this is the
        // new app now) or given up, sessions that were never finished.
        work(this::cleanUp);
        work(this::abandonOldSessions);
    }

    // ================================================================ Bridge.Updates

    @Override
    public boolean available() {
        return supported;
    }

    @Override
    public String stateJson() {
        return state.json();
    }

    @Override
    public void check(boolean askedByPlayer) {
        if (!supported || destroyed) {
            return;
        }
        if (state.busy() || handing || waitingForSettings) {
            publish(state);                     // already at work: say where it stands
            return;
        }
        startCheck(askedByPlayer, false);
    }

    @Override
    public void install() {
        if (!supported || destroyed || handing || waitingForSettings) {
            return;
        }
        String s = state.state;
        if (UpdateState.CHECKING.equals(s) || UpdateState.DOWNLOADING.equals(s)) {
            return;
        }
        if (UpdateState.CONFIRM.equals(s)) {
            if (confirmIntent != null) {
                showConfirm();                  // the player closed Android's dialog: show it again
            }
            return;
        }
        if (!realApp) {
            // A debug build is another app (".debug"): Android would refuse the real one as its update.
            publish(UpdateState.error(state.info, UpdateRules.WORDS_TEST_BUILD));
            return;
        }
        if (!canInstall()) {
            openUnknownAppsSettings();          // before downloading: no use fetching what may not be installed
            return;
        }
        if (UpdateState.READY.equals(s) && readyFile != null && readyInfo != null) {
            handToAndroid();
            return;
        }
        UpdateInfo info = state.info;
        boolean fresh = infoAt > 0 && SystemClock.uptimeMillis() - infoAt < FRESH_MS;
        if (UpdateState.AVAILABLE.equals(s) && info != null && fresh
                && UpdateRules.verdict(info, installedCode, Build.VERSION.SDK_INT) == UpdateRules.Verdict.NEWER) {
            startDownload(info);
        } else {
            startCheck(true, true);             // ask GitHub first (an error may come from old news)
        }
    }

    // ================================================================ called by MainActivity

    /** The app came to the front (also right after start). */
    void onResume() {
        if (!supported || destroyed) {
            return;
        }
        resumed = true;
        if (waitingForSettings) {
            backFromSettings();
            return;
        }
        if (goOnAfterRestart) {
            goOnAfterRestart = false;
            if (canInstall()) {
                startCheck(true, true);
                return;
            }
        }
        if (confirmPending && confirmIntent != null) {
            showConfirm();
            return;
        }
        if (!state.busy() && !handing && !UpdateState.READY.equals(state.state)
                && UpdateRules.autoCheckDue(System.currentTimeMillis(), prefs.getLong(KEY_LAST_SUCCESS, 0), lastTry)) {
            startCheck(false, false);
        }
    }

    /** Results of activities this class started (request codes 100 to 199). */
    void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQUEST_UNKNOWN_APPS && waitingForSettings && !destroyed) {
            backFromSettings();                 // the page gives no useful result code: ask Android again
        }
    }

    /** The Activity is going away: stop the work, unregister, delete the downloaded file. */
    void onDestroy() {
        if (destroyed) {
            return;
        }
        destroyed = true;
        job++;
        liveJob = job;                          // a running download stops at its next block
        main.removeCallbacksAndMessages(null);
        if (receiver != null) {
            try {
                activity.unregisterReceiver(receiver);
            } catch (IllegalArgumentException ignored) {
                // was not registered
            }
            receiver = null;
        }
        if (lifecycle != null) {
            activity.unregisterActivityLifecycleCallbacks(lifecycle);
            lifecycle = null;
        }
        if (supported) {
            work(this::cleanUp);                // a committed session keeps its own copy
        }
        worker.shutdown();
    }

    // ================================================================ the state machine (main thread)

    private void publish(UpdateState s) {
        state = s;
        events.send(s.event());
    }

    private void startCheck(boolean asked, boolean thenInstall) {
        final UpdateState before = state;
        final int id = ++job;
        liveJob = id;
        lastTry = System.currentTimeMillis();
        publish(UpdateState.of(UpdateState.CHECKING, before.info));
        work(() -> {
            UpdateInfo info = null;
            String words = null;
            boolean noRelease = false;
            try {
                String text = fetchText(GameUrls.VERSION_JSON_URL);
                if (text == null) {
                    noRelease = true;           // 404: nothing published yet
                } else {
                    info = UpdateInfo.parse(text);
                }
            } catch (UpdateInfo.BadFile e) {
                Log.w(TAG, "version.json refused: " + e.getMessage());
                words = UpdateRules.WORDS_BAD_INFO;
            } catch (IOException | RuntimeException e) {
                Log.i(TAG, "update check failed: " + e);
                words = UpdateRules.WORDS_OFFLINE;
            }
            final UpdateInfo got = info;
            final String failed = words;
            final boolean none = noRelease;
            onMain(id, () -> checkDone(before, got, none, failed, asked, thenInstall));
        });
    }

    private void checkDone(UpdateState before, UpdateInfo info, boolean noRelease, String failed,
            boolean asked, boolean thenInstall) {
        if (failed != null) {
            if (asked) {
                publish(UpdateState.error(before.info, failed));
            } else {
                // A check of its own that failed (no internet) is not news: keep what was known.
                publish(before.busy() ? UpdateState.START : before);
            }
            return;
        }
        infoAt = SystemClock.uptimeMillis();
        prefs.edit()
                .putLong(KEY_LAST_SUCCESS, System.currentTimeMillis())
                .putString(KEY_LAST_INFO, info == null ? "" : info.toJson())
                .apply();
        UpdateRules.Verdict v = noRelease ? UpdateRules.Verdict.NOT_NEWER
                : UpdateRules.verdict(info, installedCode, Build.VERSION.SDK_INT);
        if (readyInfo != null && (info == null || !readyInfo.sha256.equals(info.sha256))) {
            forgetReadyFile();                  // a different release is out now
        }
        if (v == UpdateRules.Verdict.NEWER && readyInfo != null) {
            publish(UpdateState.of(UpdateState.READY, readyInfo));    // already downloaded and checked
            if (thenInstall) {
                install();
            }
        } else if (v == UpdateRules.Verdict.NEWER) {
            publish(UpdateState.of(UpdateState.AVAILABLE, info));
            if (thenInstall) {
                install();
            }
        } else if (v == UpdateRules.Verdict.NEEDS_NEWER_ANDROID && (asked || thenInstall)) {
            publish(UpdateState.error(null, UpdateRules.WORDS_NEEDS_NEWER_ANDROID));
        } else {
            publish(UpdateState.of(UpdateState.NONE, null));
        }
    }

    private void startDownload(UpdateInfo info) {
        forgetReadyFile();
        final int id = ++job;
        liveJob = id;
        publish(UpdateState.downloading(info, 0));
        work(() -> {
            File file = null;
            String words;
            try {
                long free = freeBytes();
                if (free >= 0 && free < info.size + SPARE_BYTES) {
                    throw new Stop(UpdateRules.WORDS_SPACE);
                }
                file = download(id, info);
                words = checkApk(file, info);
            } catch (Stop e) {
                words = e.words;
            } catch (IOException e) {
                Log.i(TAG, "update download failed: " + e);
                words = noSpace(e) ? UpdateRules.WORDS_SPACE : UpdateRules.WORDS_STOPPED;
            } catch (RuntimeException e) {
                Log.w(TAG, "update download failed", e);
                words = UpdateRules.WORDS_FAILED;
            }
            if (words != null && file != null) {
                delete(file);
            }
            final File done = words == null ? file : null;
            final String failed = words;
            onMain(id, () -> downloadDone(info, done, failed));
        });
    }

    private void downloadDone(UpdateInfo info, File file, String failed) {
        if (failed != null || file == null) {
            publish(UpdateState.error(info, failed));
            return;
        }
        readyFile = file;
        readyInfo = info;
        publish(UpdateState.of(UpdateState.READY, info));
        handToAndroid();                        // the player asked for it: go straight on
    }

    /** Copies the checked APK into a PackageInstaller session and commits it; Android then asks the player. */
    private void handToAndroid() {
        if (!canInstall()) {
            openUnknownAppsSettings();
            return;
        }
        final File file = readyFile;
        final UpdateInfo info = readyInfo;
        if (file == null || info == null) {
            return;
        }
        handing = true;
        final int id = ++job;
        liveJob = id;
        work(() -> {
            String failed = null;
            try {
                // The file is checked again right before it goes: it sat in the cache meanwhile.
                failed = sameFile(file, info) ? commit(file) : UpdateRules.WORDS_DAMAGED;
            } catch (IOException e) {
                Log.w(TAG, "update session failed: " + e);
                failed = noSpace(e) ? UpdateRules.WORDS_SPACE : UpdateRules.WORDS_FAILED;
            } catch (RuntimeException e) {
                Log.w(TAG, "update session failed", e);
                failed = UpdateRules.WORDS_FAILED;
            }
            final String words = failed;
            onMain(id, () -> {
                handing = false;
                if (words != null) {
                    if (UpdateRules.WORDS_DAMAGED.equals(words)) {
                        forgetReadyFile();
                    }
                    sessionId = -1;
                    publish(UpdateState.error(info, words));
                }
                // else: Android answers through the status receiver (onStatus)
            });
        });
    }

    /** Android's answer about the session (main thread). */
    private void onStatus(Intent intent) {
        int id = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1);
        if (destroyed || id < 0 || id != sessionId || !token.equals(intent.getStringExtra(EXTRA_TOKEN))) {
            return;                             // not Android's answer about the session we are waiting for
        }
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        UpdateInfo info = readyInfo != null ? readyInfo : state.info;
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = confirmIntentOf(intent);
            if (confirm == null) {
                sessionId = -1;
                publish(UpdateState.error(info, UpdateRules.WORDS_FAILED));
                return;
            }
            // Android's own installer screen. It needs no rights to our files.
            confirm.removeFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
            confirmIntent = confirm;
            confirmPending = true;
            publish(UpdateState.of(UpdateState.CONFIRM, info));
            if (resumed) {
                showConfirm();
            }
            return;
        }
        sessionId = -1;
        confirmIntent = null;
        confirmPending = false;
        if (status == PackageInstaller.STATUS_SUCCESS) {
            // Usually never seen: Android replaces this app (and stops it) as it installs.
            forgetReadyFile();
            publish(UpdateState.of(UpdateState.NONE, null));
            return;
        }
        Log.i(TAG, "update not installed, status " + status + ": "
                + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        if (status != PackageInstaller.STATUS_FAILURE_ABORTED && status != PackageInstaller.STATUS_FAILURE_STORAGE) {
            forgetReadyFile();                  // Android refused this file: never offer it again as is
        }
        publish(UpdateState.error(info, UpdateRules.words(status)));
    }

    private void showConfirm() {
        Intent confirm = confirmIntent;
        if (confirm == null) {
            return;
        }
        confirmPending = false;
        try {
            activity.startActivity(confirm);
        } catch (ActivityNotFoundException | SecurityException e) {
            Log.w(TAG, "Android's install screen could not be opened", e);
            confirmIntent = null;
            sessionId = -1;
            publish(UpdateState.error(state.info, UpdateRules.WORDS_FAILED));
        }
    }

    // ---- "Install unknown apps" ----

    private boolean canInstall() {
        try {
            return activity.getPackageManager().canRequestPackageInstalls();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private void openUnknownAppsSettings() {
        Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + activity.getPackageName()));
        try {
            waitingForSettings = true;
            prefs.edit().putLong(KEY_SETTINGS_AT, System.currentTimeMillis()).apply();
            activity.startActivityForResult(intent, REQUEST_UNKNOWN_APPS);
        } catch (ActivityNotFoundException | SecurityException e) {
            waitingForSettings = false;
            prefs.edit().remove(KEY_SETTINGS_AT).apply();
            publish(UpdateState.error(state.info, UpdateRules.WORDS_NOT_ALLOWED));
        }
    }

    private void backFromSettings() {
        waitingForSettings = false;
        prefs.edit().remove(KEY_SETTINGS_AT).apply();
        if (canInstall()) {
            install();                          // goes on where it stopped (download, or hand over)
        } else {
            publish(UpdateState.error(state.info, UpdateRules.WORDS_NOT_ALLOWED));
        }
    }

    // ---- what is kept on the phone ----

    /** After a restart within 6 hours the page still learns what the last check found. */
    private void restore() {
        long now = System.currentTimeMillis();
        long settingsAt = prefs.getLong(KEY_SETTINGS_AT, 0);
        if (settingsAt > 0) {
            prefs.edit().remove(KEY_SETTINGS_AT).apply();
            goOnAfterRestart = settingsAt <= now && now - settingsAt < SETTINGS_RETURN_MS;
        }
        String text = prefs.getString(KEY_LAST_INFO, null);
        if (text == null) {
            return;
        }
        if (text.isEmpty()) {
            if (!UpdateRules.autoCheckDue(now, prefs.getLong(KEY_LAST_SUCCESS, 0), 0)) {
                state = UpdateState.of(UpdateState.NONE, null);
            }
            return;
        }
        try {
            UpdateInfo info = UpdateInfo.parse(text);
            UpdateRules.Verdict v = UpdateRules.verdict(info, installedCode, Build.VERSION.SDK_INT);
            if (v == UpdateRules.Verdict.NEWER) {
                state = UpdateState.of(UpdateState.AVAILABLE, info);
            } else if (!UpdateRules.autoCheckDue(now, prefs.getLong(KEY_LAST_SUCCESS, 0), 0)) {
                state = UpdateState.of(UpdateState.NONE, null);
            }
        } catch (UpdateInfo.BadFile e) {
            prefs.edit().remove(KEY_LAST_INFO).apply();
        }
    }

    private void forgetReadyFile() {
        final File f = readyFile;
        readyFile = null;
        readyInfo = null;
        if (f != null) {
            work(() -> delete(f));
        }
    }

    // ---- Android's broadcast and the Activity's life ----

    private void listen() {
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent != null && statusAction.equals(intent.getAction())) {
                    onStatus(intent);
                }
            }
        };
        IntentFilter filter = new IntentFilter(statusAction);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            // Android 10 to 12 have no "not exported" for a receiver made in code, so another app
            // could send it something. What arrives is only acted on when it carries this run's
            // random token (only Android, through our own PendingIntent, has it) and names the
            // session this app just made.
            registerOld(filter);
        }
        lifecycle = new Application.ActivityLifecycleCallbacks() {
            @Override
            public void onActivityResumed(Activity a) {
                resumed = true;
            }

            @Override
            public void onActivityPaused(Activity a) {
                resumed = false;
            }

            @Override
            public void onActivityCreated(Activity a, Bundle b) {
            }

            @Override
            public void onActivityStarted(Activity a) {
            }

            @Override
            public void onActivityStopped(Activity a) {
            }

            @Override
            public void onActivitySaveInstanceState(Activity a, Bundle b) {
            }

            @Override
            public void onActivityDestroyed(Activity a) {
            }
        };
        activity.registerActivityLifecycleCallbacks(lifecycle);
    }

    // Before Android 13 a receiver made in code can only be visible to other apps; see listen().
    @SuppressWarnings("UnspecifiedRegisterReceiverFlag")
    private void registerOld(IntentFilter filter) {
        activity.registerReceiver(receiver, filter, null, main);
    }

    @SuppressWarnings("deprecation")
    private static Intent confirmIntentOf(Intent status) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return status.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class);
        }
        Object o = status.getParcelableExtra(Intent.EXTRA_INTENT);
        return o instanceof Intent ? (Intent) o : null;
    }

    // ================================================================ the worker thread

    /** Something went wrong that the player can be told in plain words. */
    private static final class Stop extends Exception {
        final String words;

        Stop(String words) {
            super(words);
            this.words = words;
        }
    }

    private void work(Runnable r) {
        try {
            worker.execute(r);
        } catch (RejectedExecutionException ignored) {
            // the Activity is gone
        }
    }

    /** Runs {@code r} on the main thread if job {@code id} is still the current one. */
    private void onMain(int id, Runnable r) {
        main.post(() -> {
            if (!destroyed && id == job) {
                r.run();
            }
        });
    }

    /**
     * Opens an https address, following redirects by hand so that every hop is checked.
     *
     * @return the connection with a 200 answer, or null for 404 when {@code allow404}
     */
    private HttpURLConnection open(String url, boolean allow404) throws IOException {
        String at = url;
        for (int hop = 0; hop <= UpdateRules.MAX_REDIRECTS; hop++) {
            if (!UpdateRules.allowedUrl(at)) {
                throw new IOException("not an https address");
            }
            HttpURLConnection c = (HttpURLConnection) URI.create(at).toURL().openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(CONNECT_TIMEOUT_MS);
            c.setReadTimeout(READ_TIMEOUT_MS);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", "IndiCityApp/" + installedCode);
            c.setRequestProperty("Accept-Encoding", "identity");    // the length must be the file's
            int code = c.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String next = UpdateRules.redirectTarget(at, c.getHeaderField("Location"));
                c.disconnect();
                if (next == null) {
                    throw new IOException("redirect to a place that is not https");
                }
                at = next;
                continue;
            }
            if (code == 200) {
                return c;
            }
            c.disconnect();
            if (code == 404 && allow404) {
                return null;
            }
            throw new IOException("answer " + code);
        }
        throw new IOException("too many redirects");
    }

    /** version.json as text, or null when GitHub has no release yet (404). */
    private String fetchText(String url) throws IOException, UpdateInfo.BadFile {
        HttpURLConnection c = open(url, true);
        if (c == null) {
            return null;
        }
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                if (out.size() + n > UpdateInfo.MAX_JSON_BYTES) {
                    throw new UpdateInfo.BadFile("too long");
                }
                out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            c.disconnect();
        }
    }

    /**
     * Downloads the APK into the cache folder, counting and hashing as it comes, and stops as soon
     * as it is longer than version.json said. A checked file from an earlier try is used again.
     */
    private File download(int id, UpdateInfo info) throws IOException, Stop {
        if (!dir.isDirectory() && !dir.mkdirs()) {
            throw new IOException("no cache folder");
        }
        File done = new File(dir, "indi-city-" + info.versionCode + ".apk");
        if (done.isFile() && sameFile(done, info)) {
            return done;
        }
        delete(done);
        File part = new File(dir, PART);
        HttpURLConnection c = open(GameUrls.APK_URL, false);
        try {
            long length = c.getContentLengthLong();
            if (length > UpdateInfo.MAX_APK_BYTES) {
                throw new Stop(UpdateRules.WORDS_TOO_BIG);
            }
            if (length >= 0 && length != info.size) {
                throw new Stop(UpdateRules.WORDS_DAMAGED);
            }
            MessageDigest sha = sha256();
            long got = 0;
            long lastNews = 0;
            byte[] buf = new byte[64 * 1024];
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                int n;
                while ((n = in.read(buf)) > 0) {
                    if (liveJob != id) {
                        throw new IOException("stopped");
                    }
                    got += n;
                    if (got > info.size) {
                        throw new Stop(UpdateRules.WORDS_DAMAGED);
                    }
                    out.write(buf, 0, n);
                    sha.update(buf, 0, n);
                    long now = SystemClock.uptimeMillis();
                    if (now - lastNews >= UpdateRules.PROGRESS_EVERY_MS) {
                        lastNews = now;
                        final double p = (double) got / info.size;
                        onMain(id, () -> publish(UpdateState.downloading(info, p)));
                    }
                }
                out.getFD().sync();
            }
            if (got != info.size || !UpdateRules.hex(sha.digest()).equals(info.sha256)) {
                throw new Stop(UpdateRules.WORDS_DAMAGED);
            }
            onMain(id, () -> publish(UpdateState.downloading(info, 1)));
            if (!part.renameTo(done)) {
                throw new IOException("could not keep the download");
            }
            return done;
        } catch (IOException | Stop | RuntimeException e) {
            delete(part);
            throw e;
        } finally {
            c.disconnect();
        }
    }

    /**
     * The checks before Android is asked: this app, the version in version.json and newer than
     * the installed one, runs on this Android, signed by the same key.
     *
     * @return null when all is well, else the player's words
     */
    private String checkApk(File apk, UpdateInfo info) {
        ApkCheck.Facts next = ApkCheck.archive(activity, apk);
        if (next == null) {
            return UpdateRules.WORDS_DAMAGED;
        }
        if (!activity.getPackageName().equals(next.packageName)) {
            return UpdateRules.WORDS_OTHER_APP;
        }
        if (next.versionCode != info.versionCode) {
            return UpdateRules.WORDS_DAMAGED;   // not the file version.json describes
        }
        if (next.versionCode <= installedCode) {
            return UpdateRules.WORDS_NOT_NEWER;
        }
        if (next.minSdk > Build.VERSION.SDK_INT) {
            return UpdateRules.WORDS_NEEDS_NEWER_ANDROID;
        }
        ApkCheck.Facts now = ApkCheck.installed(activity);
        if (now == null || !UpdateRules.sameSigner(now.signers, next.signers, next.history, info.certSha256)) {
            return UpdateRules.WORDS_KEY;
        }
        return null;
    }

    /** True when the file is exactly the APK version.json describes (length and SHA-256). */
    private static boolean sameFile(File f, UpdateInfo info) {
        if (!f.isFile() || f.length() != info.size) {
            return false;
        }
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest sha = sha256();
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                sha.update(buf, 0, n);
            }
            return UpdateRules.hex(sha.digest()).equals(info.sha256);
        } catch (IOException e) {
            return false;
        }
    }

    /** Writes the file into a new session and commits it. @return null, or the player's words */
    private String commit(File apk) throws IOException {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(activity.getPackageName());
        params.setSize(apk.length());
        params.setInstallReason(android.content.pm.PackageManager.INSTALL_REASON_USER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            params.setPackageSource(PackageInstaller.PACKAGE_SOURCE_DOWNLOADED_FILE);
        }
        int id = installer.createSession(params);
        boolean committed = false;
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk);
                    OutputStream out = session.openWrite("indi-city.apk", 0, apk.length())) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                }
                session.fsync(out);
            }
            // Explicit (this package only), and mutable because Android writes the answer into it.
            Intent answer = new Intent(statusAction)
                    .setPackage(activity.getPackageName())
                    .putExtra(EXTRA_TOKEN, token);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                flags |= PendingIntent.FLAG_MUTABLE;
            }
            PendingIntent pending = PendingIntent.getBroadcast(activity, id, answer, flags);
            sessionId = id;
            session.commit(pending.getIntentSender());
            committed = true;
            return null;
        } finally {
            if (!committed) {
                sessionId = -1;
                try {
                    installer.abandonSession(id);
                } catch (RuntimeException ignored) {
                    // already gone
                }
            }
        }
    }

    /** Sessions of this app from an earlier run that were never finished. */
    private void abandonOldSessions() {
        try {
            PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
            for (PackageInstaller.SessionInfo s : installer.getMySessions()) {
                if (s.getSessionId() != sessionId) {
                    installer.abandonSession(s.getSessionId());
                }
            }
        } catch (RuntimeException e) {
            Log.i(TAG, "old update sessions: " + e);
        }
    }

    /** Deletes the update folder's files (not while a file is being kept for the player). */
    private void cleanUp() {
        File[] files = dir.listFiles();
        if (files == null) {
            return;
        }
        for (File f : files) {
            delete(f);
        }
    }

    private static void delete(File f) {
        if (f != null && f.exists() && !f.delete()) {
            Log.i(TAG, "could not delete " + f.getName());
        }
    }

    /**
     * The room the download may use, counting what Android would clear from other apps' caches
     * for it; below 0 when Android does not say. Worker thread (Android may clear caches meanwhile).
     */
    private long freeBytes() {
        try {
            StorageManager sm = activity.getSystemService(StorageManager.class);
            File cache = activity.getCacheDir();
            return sm == null ? -1 : sm.getAllocatableBytes(sm.getUuidForPath(cache));
        } catch (IOException | RuntimeException e) {
            return -1;
        }
    }

    private static boolean noSpace(IOException e) {
        String m = String.valueOf(e.getMessage());
        return m.contains("ENOSPC") || m.contains("No space");
    }

    private static MessageDigest sha256() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
