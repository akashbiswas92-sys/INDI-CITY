package com.indicity.game;

import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the game's page can ask the app: the object {@code window.IndiApp}.
 *
 * Rules that keep it harmless:
 * - Every method first checks that the page in the view is the game ({@link Host#pageAllowed()}).
 *   If it is not, the method does nothing and answers "" / 0 / false.
 * - No method takes an address, a path, or anything that reaches a shell or an intent. The update
 *   addresses are constants in {@link GameUrls}; a saved file gets a cleaned name and always lands
 *   in Downloads.
 * - A voice speaks exactly the text it is handed. The child-safety checks live in the game, above
 *   every voice and every AI: nothing here adds, changes or invents words.
 *
 * - The model engine ({@link Llm}) only gets ids it checks itself, a download link it checks
 *   itself (https, Hugging Face first), and the request it writes an answer for: the engine adds
 *   no words of its own and the game's safety checks stay above it.
 *
 * The page calls these methods on a background thread. Commands (the void methods) are passed on
 * to the main thread before they reach {@link Updates}, {@link Voice} or {@link Llm}, in the order
 * they came; questions (the methods that answer) are answered at once on the calling thread, so
 * the answers must be thread-safe.
 *
 * This class uses no Android view classes, so the unit tests run it on any computer.
 */
final class Bridge {

    /** The name of the object in the page. */
    static final String NAME = "IndiApp";

    /** What the bridge needs from the app around it. Implemented by {@link MainActivity}. */
    interface Host {
        /** True while the page in the view is the game. Any thread. */
        boolean pageAllowed();

        /** Runs {@code r} on the main thread, later. Any thread. */
        void onMain(Runnable r);

        int versionCode();

        String versionName();

        /** BuildConfig.SELF_UPDATE: false in a build that must not update itself (Play Store). */
        boolean selfUpdate();

        /** Version name of the phone's WebView, "" when unknown. */
        String webViewVersion();

        /** Android API level of the phone (34 = Android 14). */
        int androidApi();

        /** The phone's model name. */
        String model();

        /**
         * Writes a text file into Downloads and tells the player. The name is already cleaned.
         * Called on the bridge's thread.
         *
         * @return true when the file is saved
         */
        boolean saveText(String safeName, String mime, String text);

        /** The note about the last rebuild after Android closed the page, once; then "". */
        String takeLastCrash();

        /**
         * Why the app's last run ended, once; then "": {"exits":[what Android recorded],
         * "trail":[the app's last steps before it]} (see {@link ExitReasons}, {@link Trail}).
         */
        default String takeRestartInfo() {
            return "";
        }

        /** One step of the game's own for the app's trail (already cleaned and short). */
        default void note(String what) {
        }

        /** The phone's memory in MB (ActivityManager totalMem), -1 when unknown. */
        long totalMemMb();

        /**
         * The memory watchdog's last reading (see {@link MemoryWatch.Reading}): phone free memory,
         * the app's own, the model's cache, in MB. "" before the first. Any thread, at once.
         */
        String memoryJson();

        /** "landscape" or "portrait": how the app holds the screen now. Any thread. */
        String orientation();

        /** Holds the screen this way from now on, also at the next start. Main thread. */
        void setOrientation(String orientation);
    }

    /**
     * The updater, as the bridge sees it. Implemented by {@link Updater}.
     * {@link #available()} and {@link #stateJson()} are called on the bridge's thread and must be
     * thread-safe; {@link #check(boolean)} and {@link #install()} are called on the main thread.
     */
    interface Updates {
        /** True when the app can really update itself on this phone: the "update" capability. */
        boolean available();

        /**
         * {"state":"idle|checking|none|available|downloading|ready|confirm|error","versionCode":13,
         * "versionName":"1.0.13","size":123456,"progress":0.42,"notes":"…","error":"plain words"}
         */
        String stateJson();

        /** Ask GitHub now. {@code askedByPlayer} is true when the page asked (no 6 hour wait). */
        void check(boolean askedByPlayer);

        /** Download, check, and hand the new app to Android, which asks the player. */
        void install();
    }

    /**
     * The phone's voice and its ears, as the bridge sees them. Implemented by {@link Speech}.
     * {@link #ttsAvailable()}, {@link #listenAvailable()} and {@link #voicesJson()} are called on
     * the bridge's thread and must be thread-safe; everything else is called on the main thread.
     */
    interface Voice {
        /** True once a TextToSpeech engine came up: the "tts" capability. */
        boolean ttsAvailable();

        /** True when SpeechRecognizer.isRecognitionAvailable: the "listen" capability. */
        boolean listenAvailable();

        /** [{"name":"hi-in-x-hia-local","lang":"hi-IN","local":true,"def":false}, …]; "[]" until ready. */
        String voicesJson();

        /** Speaks exactly {@code text}. Rate and pitch as in the Web Speech API (1 = normal). */
        void speak(int id, String text, String voiceName, String lang, float rate, float pitch, float volume);

        /** Stops speaking and clears the queue. */
        void stopSpeaking();

        /** Starts listening (asks for the microphone the first time). One session at a time. */
        void listenStart(int id, String lang, boolean interim);

        /** Finish and give the result. */
        void listenStop();

        /** Cancel, no result. */
        void listenAbort();
    }

    /**
     * 🧩 The player's own model in the native engine, as the bridge sees it. Implemented by
     * {@link Llm}. {@link #available()} and {@link #stateJson()} are called on the bridge's thread
     * and must be thread-safe; everything else is called on the main thread.
     */
    interface Llm {
        /** True when the native engine runs on this phone: the "llm" capability. */
        boolean available();

        /** The JSON of llmState() (see {@link ModelState}). */
        String stateJson();

        /** The system file picker; the chosen file is copied into the app. */
        void importFile();

        /** Downloads a model from a Hugging Face link. */
        void download(String url);

        /** Stops the import or download, or clears the last one that failed. */
        void cancelTask();

        /** Deletes a model (unloading it first if it is loaded). */
        void remove(String id);

        /** Chooses the model the engine uses. */
        void use(String id);

        /** Loads the active model in the background. */
        void load();

        /** Frees the model's memory. */
        void unload();

        /** Writes an answer: events "llm" with this id, ending in exactly one "done" or "error". */
        void chat(int id, String requestJson);

        /** Stops the answer {@code id} (it then ends with "done"). */
        void stop(int id);
    }

    private static final String IDLE = "{\"state\":\"idle\"}";
    /** llmState() when the engine side cannot answer. */
    static final String LLM_NONE = "{\"models\":[],\"active\":\"\",\"loaded\":\"\",\"loading\":false,"
            + "\"how\":\"\",\"busy\":false,\"task\":null,\"free\":0,\"used\":0,\"speed\":null}";

    private final Host host;
    private final Updates updates;
    private final Voice voice;
    private final Llm llm;

    Bridge(Host host, Updates updates, Voice voice, Llm llm) {
        this.host = host;
        this.updates = updates;
        this.voice = voice;
        this.llm = llm;
    }

    // ---------------------------------------------------------------- the app itself

    /** versionCode of the app. */
    @JavascriptInterface
    public int version() {
        return host.pageAllowed() ? host.versionCode() : 0;
    }

    /**
     * {"versionCode":12,"versionName":"1.0.12","caps":["update","saveText","tts","listen","llm"],
     * "webview":"143.0.7499.34","android":34,"model":"SM-S911B"}.
     * "caps" lists only what really works on this phone.
     */
    @JavascriptInterface
    public String info() {
        if (!host.pageAllowed()) {
            return "";
        }
        try {
            JSONArray caps = new JSONArray();
            if (updateOn()) {
                caps.put("update");
            }
            caps.put("saveText");
            if (ttsOn()) {
                caps.put("tts");
            }
            if (listenOn()) {
                caps.put("listen");
            }
            if (llmOn()) {
                caps.put("llm");
            }
            caps.put("orientation");
            caps.put("memory");
            JSONObject o = new JSONObject();
            o.put("versionCode", host.versionCode());
            o.put("versionName", text(host.versionName()));
            o.put("caps", caps);
            o.put("webview", text(host.webViewVersion()));
            o.put("android", host.androidApi());
            o.put("model", text(host.model()));
            o.put("ramMb", host.totalMemMb());
            return o.toString();
        } catch (JSONException e) {
            return "";
        }
    }

    /** Once after the page was rebuilt because Android closed it; then "" again. */
    @JavascriptInterface
    public String lastCrash() {
        return host.pageAllowed() ? text(host.takeLastCrash()) : "";
    }

    /**
     * Once per start of the app: why its last run ended, as Android recorded it (low memory,
     * crash, native crash, not responding, stopped…), and the app's last steps before it, as JSON
     * {"exits":[{"t","process","reason","status","importance","pssMb","rssMb","description"}],
     * "trail":[{"t","e","m"}]}; then "".
     */
    @JavascriptInterface
    public String restartInfo() {
        if (!host.pageAllowed()) {
            return "";
        }
        try {
            return text(host.takeRestartInfo());
        } catch (RuntimeException e) {
            return "";
        }
    }

    /**
     * A step of the game's (a panel opened, a character loaded…) for the app's own trail, which is
     * kept even when the whole app is closed. At most {@link #MAX_NOTE} characters; one line.
     */
    @JavascriptInterface
    public void note(String what) {
        String clean = cleanNote(what);
        if (host.pageAllowed() && clean != null) {
            host.note(clean);
        }
    }

    static final int MAX_NOTE = 160;

    /** One line, no control characters, at most {@link #MAX_NOTE} characters; null for nothing. */
    static String cleanNote(String what) {
        if (what == null) {
            return null;
        }
        StringBuilder b = new StringBuilder(Math.min(what.length(), MAX_NOTE));
        for (int i = 0; i < what.length() && b.length() < MAX_NOTE; i++) {
            char c = what.charAt(i);
            b.append(c < ' ' || c == 0x7f ? ' ' : c);
        }
        String t = b.toString().trim();
        return t.isEmpty() ? null : "game: " + t;
    }

    /**
     * The phone's and the app's memory right now (for the game's 📋 error log), as JSON:
     * {"availMb","lowMb","low","totalMb","appMb","appAnonMb","appFileMb","model","kvMb","workMb","freed"}.
     * Answered at once from the last reading (every few seconds): never slow.
     */
    @JavascriptInterface
    public String memory() {
        if (!host.pageAllowed()) {
            return "";
        }
        try {
            return text(host.memoryJson());
        } catch (RuntimeException e) {
            return "";
        }
    }

    /** "landscape" or "portrait". */
    @JavascriptInterface
    public String orientation() {
        if (!host.pageAllowed()) {
            return "";
        }
        try {
            return Orientation.saved(host.orientation());
        } catch (RuntimeException e) {
            return Orientation.LANDSCAPE;
        }
    }

    /** 📱 Portrait / 🖥 Landscape: "landscape" or "portrait"; anything else is ignored. */
    @JavascriptInterface
    public void setOrientation(String orientation) {
        final String o = Orientation.clean(orientation);
        if (host.pageAllowed() && o != null) {
            host.onMain(() -> host.setOrientation(o));
        }
    }

    /**
     * Writes {@code text} into the phone's Downloads. The name is cleaned ({@link FileTypes#safeName});
     * the kind follows the name's ending, {@code mime} is only the page's wish.
     *
     * @return true when saved
     */
    @JavascriptInterface
    public boolean saveText(String name, String mime, String text) {
        if (!host.pageAllowed() || text == null || text.length() > FileTypes.MAX_SAVE_CHARS) {
            return false;
        }
        String safe = FileTypes.safeName(name);
        try {
            return host.saveText(safe, FileTypes.mimeForName(safe), text);
        } catch (RuntimeException e) {
            return false;
        }
    }

    // ---------------------------------------------------------------- the updater

    @JavascriptInterface
    public String updateState() {
        if (!host.pageAllowed()) {
            return "";
        }
        if (!updateOn()) {
            return IDLE;
        }
        try {
            String s = updates.stateJson();
            return s == null || s.isEmpty() ? IDLE : s;
        } catch (RuntimeException e) {
            return IDLE;
        }
    }

    @JavascriptInterface
    public void checkUpdate() {
        if (host.pageAllowed() && host.selfUpdate()) {
            host.onMain(() -> updates.check(true));
        }
    }

    @JavascriptInterface
    public void installUpdate() {
        if (host.pageAllowed() && host.selfUpdate()) {
            host.onMain(updates::install);
        }
    }

    // ---------------------------------------------------------------- the phone's voice

    @JavascriptInterface
    public String ttsVoices() {
        if (!host.pageAllowed()) {
            return "";
        }
        try {
            String s = voice.voicesJson();
            return s == null || s.isEmpty() ? "[]" : s;
        } catch (RuntimeException e) {
            return "[]";
        }
    }

    /** Speaks exactly {@code text}: it is handed on untouched. */
    @JavascriptInterface
    public void ttsSpeak(int id, String text, String voiceName, String lang,
            float rate, float pitch, float volume) {
        if (!host.pageAllowed() || text == null) {
            return;
        }
        final String v = text(voiceName);
        final String l = text(lang);
        final float r = finite(rate);
        final float p = finite(pitch);
        final float vol = finite(volume);
        host.onMain(() -> voice.speak(id, text, v, l, r, p, vol));
    }

    @JavascriptInterface
    public void ttsStop() {
        if (host.pageAllowed()) {
            host.onMain(voice::stopSpeaking);
        }
    }

    // ---------------------------------------------------------------- the phone's ears

    @JavascriptInterface
    public void listenStart(int id, String lang, boolean interim) {
        if (!host.pageAllowed()) {
            return;
        }
        final String l = text(lang);
        host.onMain(() -> voice.listenStart(id, l, interim));
    }

    @JavascriptInterface
    public void listenStop() {
        if (host.pageAllowed()) {
            host.onMain(voice::listenStop);
        }
    }

    @JavascriptInterface
    public void listenAbort() {
        if (host.pageAllowed()) {
            host.onMain(voice::listenAbort);
        }
    }

    // ---------------------------------------------------------------- 🧩 the player's own model

    /** See {@link ModelState} for the fields. */
    @JavascriptInterface
    public String llmState() {
        if (!host.pageAllowed()) {
            return "";
        }
        try {
            String s = llm.stateJson();
            return s == null || s.isEmpty() ? LLM_NONE : s;
        } catch (RuntimeException e) {
            return LLM_NONE;
        }
    }

    /** Opens the phone's file picker; the chosen model is copied into the app. */
    @JavascriptInterface
    public void llmImport() {
        if (host.pageAllowed()) {
            host.onMain(llm::importFile);
        }
    }

    /** Downloads a model. The link is checked by the store: https, huggingface.co or hf.co first. */
    @JavascriptInterface
    public void llmDownload(String url) {
        if (!host.pageAllowed()) {
            return;
        }
        final String u = text(url);
        host.onMain(() -> llm.download(u));
    }

    @JavascriptInterface
    public void llmCancelTask() {
        if (host.pageAllowed()) {
            host.onMain(llm::cancelTask);
        }
    }

    @JavascriptInterface
    public void llmRemove(String id) {
        if (!host.pageAllowed()) {
            return;
        }
        final String i = text(id);
        host.onMain(() -> llm.remove(i));
    }

    @JavascriptInterface
    public void llmUse(String id) {
        if (!host.pageAllowed()) {
            return;
        }
        final String i = text(id);
        host.onMain(() -> llm.use(i));
    }

    @JavascriptInterface
    public void llmLoad() {
        if (host.pageAllowed()) {
            host.onMain(llm::load);
        }
    }

    @JavascriptInterface
    public void llmUnload() {
        if (host.pageAllowed()) {
            host.onMain(llm::unload);
        }
    }

    /**
     * Writes an answer to {@code requestJson} (llama-server style, at most 1 MB). The request is
     * handed on untouched; the engine checks it and answers with events. A longer one is cut to
     * one character over the limit, so it is refused ("too long") without the whole text being
     * passed around.
     */
    @JavascriptInterface
    public void llmChat(int id, String requestJson) {
        if (!host.pageAllowed()) {
            return;
        }
        final String r = requestJson == null || requestJson.length() > ModelRules.MAX_REQUEST_CHARS + 1
                ? (requestJson == null ? "" : requestJson.substring(0, ModelRules.MAX_REQUEST_CHARS + 1))
                : requestJson;
        host.onMain(() -> llm.chat(id, r));
    }

    @JavascriptInterface
    public void llmStop(int id) {
        if (host.pageAllowed()) {
            host.onMain(() -> llm.stop(id));
        }
    }

    // ---------------------------------------------------------------- helpers

    private boolean llmOn() {
        try {
            return llm.available();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private boolean updateOn() {
        try {
            return host.selfUpdate() && updates.available();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private boolean ttsOn() {
        try {
            return voice.ttsAvailable();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private boolean listenOn() {
        try {
            return voice.listenAvailable();
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** JavaScript's null and undefined both become "". */
    private static String text(String s) {
        return s == null || s.equals("undefined") ? "" : s;
    }

    /** A number the page left out or got wrong becomes 1 (normal speed, pitch, loudness). */
    private static float finite(float f) {
        return Float.isNaN(f) || Float.isInfinite(f) ? 1f : f;
    }
}
