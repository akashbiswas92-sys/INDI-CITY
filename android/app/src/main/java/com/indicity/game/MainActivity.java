package com.indicity.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.concurrent.atomic.AtomicReference;

/**
 * The app: one screen that shows the game from its website in a WebView, and does around it what a
 * browser would do (file picker, full screen, links, message boxes) plus what only an app can
 * (the bridge {@code window.IndiApp}, coming back after Android closed the page).
 *
 * The Activity is never rebuilt for a turn of the screen or a keyboard (see the manifest): that
 * would load the game again and lose what the player was doing.
 */
public final class MainActivity extends Activity {

    /** The log tag CI looks for: "INDI_APP: page ready". */
    static final String TAG = "INDI_APP";

    /**
     * Debug builds only: start with this extra set to true and the app shows its bundled bridge
     * test page instead of the game (the automatic test does that). Release builds ignore it and
     * do not contain the page.
     */
    static final String EXTRA_TEST_PAGE = "com.indicity.game.TEST_PAGE";
    static final String TEST_PAGE_URL = "file:///android_asset/bridge-test.html";

    /**
     * startActivityForResult codes: 1 is the page's file picker, 2 the app picker's "choose a
     * folder" (FilePicker), 100 to 199 are the updater's, 300 to 399 the model store's (Llm).
     * requestPermissions: 200 to 299 Speech, 300 to 399 Llm.
     */
    private static final int REQUEST_FILE = 1;

    private static final long BACK_AGAIN_MS = 2000;     // second press within this time leaves
    private static final long BACK_ANSWER_MS = 700;     // how long the page may take to answer "back"
    private static final long CRASH_WINDOW_MS = 60_000; // three rebuilds within this time: stop and ask
    private static final String BACK_SCRIPT =
            "(window.LVS&&LVS.App&&LVS.App.onBack)?!!LVS.App.onBack():false";

    private static final int MESSAGE_NONE = 0;
    private static final int MESSAGE_WEBVIEW = 1;
    private static final int MESSAGE_OFFLINE = 2;
    private static final int MESSAGE_CRASHES = 3;

    private final Handler main = new Handler(Looper.getMainLooper());

    private FrameLayout root;
    private WebView webView;                 // null while there is none (WebView too old, between rebuilds)
    private GameWebClient webClient;
    private GameChromeClient chromeClient;
    private PageEvents events;
    private Updater updater;
    private Speech speech;
    private Llm llm;
    private Bridge bridge;
    private MemoryWatch memoryWatch;
    private Trail trail;                     // the app's last steps, kept for the 📋 error log
    private FilePicker picker;
    private SharedPreferences appPrefs;
    private volatile String orientation = Orientation.LANDSCAPE;

    private boolean testPage;                // debug only: show the bridge test page
    private boolean started;                 // between onStart and onStop
    private boolean rebuildOnStart;          // the page was closed while the app was in the background
    private boolean loadFailed;              // the load we started hit an error
    private boolean readyLogged;             // "page ready" was logged for this page
    private volatile boolean pageAllowed;    // the page in the view is the game: read by the bridge's thread
    private volatile String webViewVersion = "";
    private String webViewPackage = "com.google.android.webview";
    private final AtomicReference<String> lastCrash = new AtomicReference<>("");
    private final AtomicReference<String> restartInfo = new AtomicReference<>("");
    private long pageStartedAt;              // uptime when the game's page last started

    private View messageView;
    private int message = MESSAGE_NONE;

    private long lastBackAt;
    private int backTicket;
    private Toast backToast;
    private Object backCallback;             // an OnBackInvokedCallback on Android 13+

    private long crashWindowStart;
    private int crashesInWindow;

    // ================================================================ life of the Activity

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent intent = getIntent();
        testPage = BuildConfig.DEBUG && intent != null && intent.getBooleanExtra(EXTRA_TEST_PAGE, false);

        // The way the screen is held is the app's: landscape unless the player chose portrait.
        appPrefs = getSharedPreferences(Orientation.PREFS, Context.MODE_PRIVATE);
        noteLastRun();
        orientation = Orientation.saved(appPrefs.getString(Orientation.KEY, null));
        setRequestedOrientation(Orientation.requested(orientation));

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        Immersive.padForInsets(root);
        Immersive.hideBars(getWindow());

        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true);   // inspect the page from a PC: debug builds only
        }

        events = new PageEvents(new PageEvents.Page() {
            @Override
            public WebView webView() {
                return webView;
            }

            @Override
            public boolean allowed() {
                return pageAllowed;
            }
        });
        updater = new Updater(this, events);
        speech = new Speech(this, events);
        memoryWatch = new MemoryWatch(this, new MemoryWatch.Model() {
            @Override
            public boolean held() {
                return llm != null && llm.held();
            }

            @Override
            public boolean answering() {
                return llm != null && llm.answering();
            }

            @Override
            public int[] memoryMb() {
                return llm == null ? new int[] {0, 0} : llm.memoryMb();
            }
        }, this::freeModelForMemory, main, trail);
        llm = new Llm(this, events, new ChatRunner.Memory() {
            @Override
            public int kvBudgetMb() {
                return memoryWatch.kvBudgetMb();
            }

            @Override
            public String refuseLoad(long fileBytes, int lastKvMb, int lastWorkMb) {
                return memoryWatch.loadRefusal(fileBytes, lastKvMb, lastWorkMb);
            }
        }, trail);
        picker = new FilePicker(this, root);
        picker.useTrail(trail);
        llm.usePicker(picker);
        bridge = new Bridge(new BridgeHost(), updater, speech, llm);
        webClient = new GameWebClient(this);
        chromeClient = new GameChromeClient(this, root, REQUEST_FILE, picker);

        listenForBack();
        startGame();
    }

    @Override
    protected void onStart() {
        super.onStart();
        started = true;
        trail.add("shown");
        memoryWatch.start();
        if (webView != null) {
            webView.onResume();
        }
        if (rebuildOnStart) {
            rebuildOnStart = false;
            rebuildAfterCrash();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        Immersive.hideBars(getWindow());
        if (message == MESSAGE_WEBVIEW) {
            startGame();                    // the player may have updated the WebView meanwhile
        }
        if (BuildConfig.SELF_UPDATE) {
            updater.onResume();
        }
        speech.onResume();
    }

    @Override
    protected void onPause() {
        speech.onPause();
        super.onPause();
    }

    @Override
    protected void onStop() {
        started = false;
        trail.add("hidden (in the background)", memoryWatch.read().toJson());
        memoryWatch.stop();                 // in the background Android's own warnings come (onTrimMemory)
        if (webView != null) {
            // Tells the page it is hidden (the game then frees its AI model). Timers are NOT
            // paused: that would stall downloads of models and voices.
            webView.onPause();
        }
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        trail.add(isFinishing() ? "app closed (by the player)" : "app closed by Android");
        memoryWatch.stop();
        main.removeCallbacksAndMessages(null);
        pageAllowed = false;
        chromeClient.reset();
        speech.onDestroy();
        updater.onDestroy();
        llm.onDestroy();                    // frees the model; a download goes on in its service
        watchNetwork(false);
        stopListeningForBack();
        destroyWebView();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            Immersive.hideBars(getWindow());
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_FILE) {
            chromeClient.onFilePicked(resultCode, data);
        } else if (requestCode == FilePicker.REQUEST_TREE) {
            picker.onTreePicked(resultCode, data);
        } else if (requestCode >= 300 && requestCode <= 399) {
            llm.onActivityResult(requestCode, resultCode, data);
        } else {
            updater.onActivityResult(requestCode, resultCode, data);
        }
    }

    /**
     * Android is short of memory: free the model (it loads again for the next answer). Android 10
     * to 13 send these levels; newer ones only say UI_HIDDEN and BACKGROUND. BACKGROUND (the app
     * is in the background and Android has started to look for memory) frees it too; otherwise
     * the game frees it by itself 2 minutes after it was hidden (src/app-model.js), so a quick
     * look at another app does not cost a new load and a new reading of the whole talk.
     */
    // The levels are deprecated from Android 15 on because newer Androids no longer send them;
    // the older ones the app runs on still do.
    @SuppressWarnings("deprecation")
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        trail.add("Android's memory warning, level " + level + (started ? "" : " (in the background)"),
                memoryWatch.read().toJson());
        if (level == TRIM_MEMORY_RUNNING_CRITICAL || level >= TRIM_MEMORY_BACKGROUND) {
            Log.i(TAG, "short of memory (" + level + "): the model is unloaded");
            llm.onLowMemory(level >= TRIM_MEMORY_COMPLETE);
        }
    }

    /**
     * The memory watchdog saw the phone about to run out of memory (in the foreground, where newer
     * Androids give no warning before closing the game's page): the model goes now and loads again
     * for the next answer. The second time within 10 minutes the player is told, once.
     */
    private void freeModelForMemory(boolean stopAnswer, long availMb, long lowMb, boolean again) {
        if (isDestroyed()) {
            return;
        }
        llm.freeForMemory(stopAnswer, availMb, lowMb, again);
        if (again) {
            Toast.makeText(this, R.string.memory_short, Toast.LENGTH_LONG).show();
        }
    }

    /**
     * Before this run starts its own trail: why the last run ended (what Android recorded, Android
     * 11 and newer) and the last steps it kept, for the game's 📋 error log (Bridge.restartInfo).
     */
    private void noteLastRun() {
        trail = new Trail(this);
        JSONArray exits = ExitReasons.sinceLastTime(this);
        for (int i = 0; i < exits.length(); i++) {
            Log.w(TAG, "the last run ended: " + exits.optJSONObject(i));
        }
        if (exits.length() > 0 || trail.before().length() > 0) {
            try {
                restartInfo.set(new JSONObject()
                        .put("time", System.currentTimeMillis())
                        .put("exits", exits)
                        .put("trail", trail.before())
                        .toString());
            } catch (JSONException ignored) {
                // cannot happen: the keys are fixed
            }
        }
        trail.add("app started");
    }

    /** 📱 Portrait / 🖥 Landscape from the game: held this way from now on, and at the next start. */
    private void applyOrientation(String wanted) {
        String o = Orientation.clean(wanted);
        if (o == null || isDestroyed()) {
            return;
        }
        if (!o.equals(orientation)) {
            trail.add("screen held " + o);
        }
        orientation = o;
        appPrefs.edit().putString(Orientation.KEY, o).apply();
        setRequestedOrientation(Orientation.requested(o));
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        speech.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    // ================================================================ the game's view

    /** Checks the phone's WebView, then builds the view and loads the game. */
    private void startGame() {
        PackageInfo info = null;
        try {
            info = WebView.getCurrentWebViewPackage();
        } catch (RuntimeException e) {
            Log.w(TAG, "no WebView package", e);
        }
        if (info != null) {
            webViewVersion = info.versionName == null ? "" : info.versionName;
            if (info.packageName != null) {
                webViewPackage = info.packageName;
            }
        }
        if (WebViewVersion.tooOld(info != null, info == null ? null : info.versionName) || !buildWebView()) {
            showMessage(MESSAGE_WEBVIEW);
            return;
        }
        hideMessage();
        loadGame();
    }

    /**
     * Builds a fresh WebView with the game's settings and puts it on the screen.
     *
     * @return false when Android could not make one (WebView missing or being updated right now)
     */
    // JavaScript is the game. Only the game's own https address is ever loaded into this view
    // (see GameWebClient), and file and content access are switched off.
    @SuppressLint("SetJavaScriptEnabled")
    private boolean buildWebView() {
        destroyWebView();
        WebView view;
        try {
            view = new WebView(this);
        } catch (RuntimeException e) {
            Log.w(TAG, "WebView could not be made", e);
            return false;
        }
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // saves, settings and sign-in live there
        s.setMediaPlaybackRequiresUserGesture(false);    // voices play after a network answer, not a tap
        s.setTextZoom(100);                              // the phone's font size must not bend the game's layout
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportMultipleWindows(false);
        s.setGeolocationEnabled(false);
        // The default name stays whole (the game reads "Android" and "Mobile" from it); the app adds its own.
        s.setUserAgentString(s.getUserAgentString() + " IndiCityApp/" + BuildConfig.VERSION_CODE);

        // Important, and not waived when hidden: the game's process is then treated like the app
        // itself, so a short visit to another app does not get the game closed first.
        view.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        view.setBackgroundColor(Color.BLACK);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setKeepScreenOn(true);
        view.setWebViewClient(webClient);
        view.setWebChromeClient(chromeClient);
        view.addJavascriptInterface(bridge, Bridge.NAME);
        // Files the page offers from the web open outside the app. The game's own "save" buttons
        // hand their text to the bridge (saveText): a WebView cannot download a blob: address.
        view.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (GameUrls.isWebDownload(url)) {
                viewOutside(url);           // the browser downloads it (also from the game's own site)
            }
        });

        root.addView(view, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        webView = view;
        if (!started) {
            view.onPause();                 // built while the app is not on screen
        }
        if (message == MESSAGE_NONE) {
            view.requestFocus();
        }
        return true;
    }

    private void destroyWebView() {
        WebView view = webView;
        webView = null;
        pageAllowed = false;
        if (view != null) {
            root.removeView(view);
            view.removeJavascriptInterface(Bridge.NAME);
            view.destroy();
        }
    }

    /** Loads the game: always exactly the same address, so the game's offline copy matches. */
    private void loadGame() {
        if (webView == null) {
            return;
        }
        loadFailed = false;
        webView.loadUrl(testPage ? TEST_PAGE_URL : GameUrls.GAME_URL);
    }

    private boolean allowedPage(String url) {
        if (GameUrls.isGame(url)) {
            return true;
        }
        return BuildConfig.DEBUG && testPage && TEST_PAGE_URL.equals(url);
    }

    // ---- called by GameWebClient (main thread) ----

    void onPageStarted(WebView view, String url) {
        if (view != webView) {
            return;
        }
        readyLogged = false;
        pageAllowed = !loadFailed && allowedPage(url);
        pageStartedAt = SystemClock.uptimeMillis();
        trail.add(pageAllowed ? "game page started" : "another page started");
        Log.i(TAG, "page started, the game's own page: " + pageAllowed);
        speech.onPageReset();               // what was being said or heard belonged to the old page
    }

    /** The address in the view changed (a new page, or the page changed its own address). */
    void onPageAddress(WebView view, String url) {
        if (view == webView) {
            pageAllowed = !loadFailed && allowedPage(url);
        }
    }

    void onPageFinished(WebView view, String url) {
        if (view != webView) {
            return;
        }
        pageAllowed = !loadFailed && allowedPage(url);
        if (loadFailed || !pageAllowed) {
            return;
        }
        if (message == MESSAGE_OFFLINE) {
            hideMessage();
        }
        if (!readyLogged && GameUrls.isGame(url)) {
            readyLogged = true;
            trail.add("game page ready");
            Log.i(TAG, "page ready");       // CI waits for exactly this line
        }
    }

    /** The page itself could not be loaded (no network, or the website answered with an error). */
    void onPageFailed(WebView view) {
        if (view != webView) {
            return;
        }
        loadFailed = true;
        pageAllowed = false;
        trail.add("game page could not load (network?)");
        showMessage(MESSAGE_OFFLINE);
    }

    /**
     * Android closed the process that draws the page (usually: out of memory; a browser shows
     * "Aw, Snap!"). The dead view is taken away and a new one is built.
     */
    void onRendererGone(WebView dead, boolean crashed, int priority) {
        // the phone's memory at this moment: was it short of memory, and how much the app held
        MemoryWatch.Reading mem = memoryWatch.readFull();      // with the app's PSS: how much the game's 3D held
        long pageAgeS = pageStartedAt == 0 ? -1 : (SystemClock.uptimeMillis() - pageStartedAt) / 1000;
        trail.add(crashed ? "game page CRASHED (its process)" : "game page CLOSED BY ANDROID (its process, priority "
                + priority + (started ? ", on screen" : ", in the background") + ")", mem.toJson());
        Log.w(TAG, "the page's process is gone, crashed=" + crashed + ", priority " + priority
                + ", on screen " + started + ", page age " + pageAgeS + " s, free " + MemoryRules.mb(mem.avail)
                + " MB (low mark " + MemoryRules.mb(mem.threshold) + " MB, low " + mem.low + "), app "
                + MemoryRules.mb(mem.appRss) + " MB, model " + (mem.held ? "loaded, cache " + mem.kvMb + " MB" : "not loaded"));
        if (dead != webView) {
            return;                         // an older view: already taken care of
        }
        try {
            lastCrash.set(new JSONObject()
                    .put("time", System.currentTimeMillis())
                    .put("crashed", crashed)
                    .put("priority", priority)
                    .put("foreground", started)
                    .put("pageAgeS", pageAgeS)
                    .put("webview", webViewVersion)
                    .put("memory", mem.toJson())
                    .put("trail", trail.now())
                    .toString());
        } catch (JSONException ignored) {
            // cannot happen: the keys are fixed and the values are plain
        }
        chromeClient.reset();
        speech.onPageReset();
        destroyWebView();

        long now = SystemClock.uptimeMillis();
        if (crashesInWindow == 0 || now - crashWindowStart > CRASH_WINDOW_MS) {
            crashWindowStart = now;
            crashesInWindow = 0;
        }
        crashesInWindow++;
        if (crashesInWindow >= 3) {
            crashesInWindow = 0;
            showMessage(MESSAGE_CRASHES);   // do not rebuild in a loop: let the player decide
        } else if (started) {
            rebuildAfterCrash();
        } else {
            rebuildOnStart = true;          // not on screen: build it again when the player comes back
        }
    }

    private void rebuildAfterCrash() {
        if (!buildWebView()) {
            showMessage(MESSAGE_WEBVIEW);
            return;
        }
        if (message != MESSAGE_NONE) {
            hideMessage();
        }
        loadGame();
        Toast.makeText(this, R.string.game_restarted, Toast.LENGTH_LONG).show();
    }

    /** Opens a web or mail link outside the app. The address was already checked by GameUrls. */
    void openOutside(String url) {
        if (GameUrls.where(url) == GameUrls.Where.OUTSIDE) {
            viewOutside(url);
        }
    }

    /** Hands a checked http(s) or mailto address to the phone's browser or mail app. */
    private void viewOutside(String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        }
    }

    /** Gives the keyboard and gamepad focus back to the game. */
    void focusGame() {
        if (webView != null && message == MESSAGE_NONE) {
            webView.requestFocus();
        }
    }

    // ================================================================ the app's own message screens

    private void showMessage(int which) {
        if (messageView == null) {
            messageView = LayoutInflater.from(this).inflate(R.layout.screen_message, root, false);
            root.addView(messageView);
        }
        message = which;
        Log.i(TAG, "message screen " + which);
        watchNetwork(which == MESSAGE_OFFLINE);
        TextView title = messageView.findViewById(R.id.message_title);
        TextView text = messageView.findViewById(R.id.message_text);
        Button button = messageView.findViewById(R.id.message_button);
        button.setEnabled(true);
        if (which == MESSAGE_WEBVIEW) {
            title.setText(R.string.webview_title);
            text.setText(R.string.webview_text);
            button.setText(R.string.webview_button);
            button.setOnClickListener(v -> openWebViewInStore());
        } else if (which == MESSAGE_CRASHES) {
            title.setText(R.string.crash_loop_title);
            text.setText(R.string.crash_loop_text);
            button.setText(R.string.try_again);
            button.setOnClickListener(v -> rebuildAfterCrash());
        } else {
            title.setText(R.string.offline_title);
            text.setText(R.string.offline_text);
            button.setText(R.string.try_again);
            button.setOnClickListener(v -> {
                button.setText(R.string.trying);
                button.setEnabled(false);
                if (webView == null && !buildWebView()) {
                    showMessage(MESSAGE_WEBVIEW);
                    return;
                }
                loadGame();                 // success hides this screen; a new failure shows it afresh
            });
        }
        if (webView != null) {
            // Screen readers must not read the page hidden behind this screen.
            webView.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        }
        keepMessageOnTop();
        button.requestFocus();
    }

    // ---- "No connection": try again by itself when the network comes (or every 20 s) ----

    private ConnectivityManager.NetworkCallback netWatch;
    private final Runnable retryOffline = this::retryOffline;

    private void watchNetwork(boolean on) {
        main.removeCallbacks(retryOffline);
        if (!on) {
            if (netWatch != null) {
                try {
                    getSystemService(ConnectivityManager.class).unregisterNetworkCallback(netWatch);
                } catch (RuntimeException e) {
                    // already gone
                }
                netWatch = null;
            }
            return;
        }
        main.postDelayed(retryOffline, 20000);
        if (netWatch != null) {
            return;
        }
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm == null) {
            return;
        }
        netWatch = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                // a moment for the address lookups to work, then try (on the main thread)
                main.removeCallbacks(retryOffline);
                main.postDelayed(retryOffline, 1500);
            }
        };
        try {
            cm.registerDefaultNetworkCallback(netWatch);
        } catch (RuntimeException e) {
            netWatch = null;                // the timer still tries
        }
    }

    private void retryOffline() {
        if (message != MESSAGE_OFFLINE || !loadFailed || isFinishing() || isDestroyed()) {
            return;                         // a try is still loading: never cut it short
        }
        if (webView == null && !buildWebView()) {
            showMessage(MESSAGE_WEBVIEW);
            return;
        }
        Log.i(TAG, "trying the game page again");
        main.postDelayed(retryOffline, 20000);   // a new failure shows this screen again and resets the timer
        loadGame();
    }

    private void hideMessage() {
        watchNetwork(false);
        if (messageView != null) {
            root.removeView(messageView);
            messageView = null;
        }
        message = MESSAGE_NONE;
        if (webView != null) {
            webView.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
            webView.requestFocus();
        }
    }

    /** A message screen stays above everything else in the layout. */
    void keepMessageOnTop() {
        if (messageView != null) {
            messageView.bringToFront();
        }
    }

    private void openWebViewInStore() {
        // The package name comes from Android itself (or is Google's WebView), never from a page.
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + webViewPackage))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException | SecurityException noStore) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=" + webViewPackage))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (ActivityNotFoundException | SecurityException e) {
                Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
            }
        }
    }

    // ================================================================ the back button

    private void listenForBack() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            OnBackInvokedCallback callback = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
            backCallback = callback;
        }
    }

    private void stopListeningForBack() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
            backCallback = null;
        }
    }

    /**
     * Android 10 to 12 send Back as a key. It is caught here, before any view sees it (no
     * onBackPressed: that is deprecated and never called on newer Androids). From Android 13 on
     * the callback registered above is used instead, so the key is left alone there.
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU && event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) {
                handleBack();
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    /**
     * Back: leave the page's full screen; else let the game close its top panel; else the first
     * press says "Press back again to leave" and a second one within 2 seconds puts the app in the
     * background. The app is never closed by Back: the running game would be lost.
     */
    private void handleBack() {
        if (picker.isOpen()) {
            picker.back();                  // up one folder, or the picker closes
            return;
        }
        if (chromeClient.leaveFullScreen()) {
            return;
        }
        if (webView == null || message != MESSAGE_NONE || !pageAllowed) {
            leaveOnSecondPress();
            return;
        }
        final int ticket = ++backTicket;
        main.postDelayed(() -> {
            if (ticket == backTicket) {     // the page did not answer in time (busy or stuck)
                backTicket++;
                leaveOnSecondPress();
            }
        }, BACK_ANSWER_MS);
        webView.evaluateJavascript(BACK_SCRIPT, value -> {
            if (ticket != backTicket) {
                return;
            }
            backTicket++;
            if (!"true".equals(value)) {
                leaveOnSecondPress();
            }
        });
    }

    private void leaveOnSecondPress() {
        long now = SystemClock.uptimeMillis();
        if (lastBackAt != 0 && now - lastBackAt < BACK_AGAIN_MS) {
            lastBackAt = 0;
            if (backToast != null) {
                backToast.cancel();
            }
            moveTaskToBack(true);
            return;
        }
        lastBackAt = now;
        backToast = Toast.makeText(this, R.string.back_again, Toast.LENGTH_SHORT);
        backToast.show();
    }

    // ================================================================ what the bridge needs

    /** The app as the bridge sees it. Its methods may be called from the bridge's own thread. */
    private final class BridgeHost implements Bridge.Host {

        @Override
        public boolean pageAllowed() {
            return pageAllowed;
        }

        @Override
        public void onMain(Runnable r) {
            main.post(r);
        }

        @Override
        public int versionCode() {
            return BuildConfig.VERSION_CODE;
        }

        @Override
        public String versionName() {
            return BuildConfig.VERSION_NAME;
        }

        @Override
        public boolean selfUpdate() {
            return BuildConfig.SELF_UPDATE;
        }

        @Override
        public String webViewVersion() {
            return webViewVersion;
        }

        @Override
        public int androidApi() {
            return Build.VERSION.SDK_INT;
        }

        @Override
        public String model() {
            return Build.MODEL;
        }

        @Override
        public boolean saveText(String safeName, String mime, String text) {
            final String saved = Downloads.saveText(getApplicationContext(), safeName, mime, text);
            main.post(() -> {
                if (isDestroyed()) {
                    return;
                }
                String words = saved == null
                        ? getString(R.string.save_failed)
                        : getString(R.string.saved_in_downloads, saved);
                Toast.makeText(MainActivity.this, words, Toast.LENGTH_LONG).show();
            });
            return saved != null;
        }

        @Override
        public String takeLastCrash() {
            return lastCrash.getAndSet("");
        }

        @Override
        public String takeRestartInfo() {
            return restartInfo.getAndSet("");
        }

        @Override
        public void note(String what) {
            trail.add(what);
        }

        @Override
        public long totalMemMb() {
            return MemoryRules.mb(memoryWatch.totalMem());
        }

        @Override
        public String memoryJson() {
            return memoryWatch.json();
        }

        @Override
        public String orientation() {
            return orientation;
        }

        @Override
        public void setOrientation(String o) {
            applyOrientation(o);
        }
    }

    // ================================================================ for the automatic tests

    /** The view that shows the page right now (null when there is none). Main thread. */
    WebView currentWebView() {
        return webView;
    }

    /** The sender of app-to-page news. */
    PageEvents pageEvents() {
        return events;
    }

    /** The page's file pickers and full screen. Main thread. */
    GameChromeClient chromeClient() {
        return chromeClient;
    }

    /** The app's own file picker. Main thread. */
    FilePicker filePicker() {
        return picker;
    }
}
