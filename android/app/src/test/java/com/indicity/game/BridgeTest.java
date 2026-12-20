package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;

import java.util.ArrayList;
import java.util.List;

/** The bridge's rules, with stand-ins for the app, the updater and the voice. */
public class BridgeTest {

    private FakeHost host;
    private FakeUpdates updates;
    private FakeVoice voice;
    private FakeLlm llm;
    private Bridge bridge;

    @Before
    public void setUp() {
        host = new FakeHost();
        updates = new FakeUpdates();
        voice = new FakeVoice();
        llm = new FakeLlm();
        bridge = new Bridge(host, updates, voice, llm);
    }

    @Test
    public void nameIsIndiApp() {
        assertEquals("IndiApp", Bridge.NAME);
    }

    @Test
    public void versionAndInfo() throws Exception {
        assertEquals(12, bridge.version());
        JSONObject info = new JSONObject(bridge.info());
        assertEquals(12, info.getInt("versionCode"));
        assertEquals("1.0.12", info.getString("versionName"));
        assertEquals("143.0.7499.34", info.getString("webview"));
        assertEquals(34, info.getInt("android"));
        assertEquals("SM-S911B", info.getString("model"));
        assertEquals(1234, info.getLong("ramMb"));
        assertEquals(7, info.length());
    }

    @Test
    public void capsWithThePlaceholdersAreOnlySaveText() {
        // The real Updater and Speech in this step say "not available": only saveText works.
        Bridge withPlaceholders = new Bridge(host, new PlaceholderUpdates(), new PlaceholderVoice(), new FakeLlm());
        assertEquals("[\"saveText\",\"orientation\",\"memory\"]", caps(withPlaceholders).toString());
    }

    @Test
    public void capsListOnlyWhatWorks() {
        assertEquals("[\"saveText\",\"orientation\",\"memory\"]", caps(bridge).toString());
        updates.available = true;
        assertEquals("[\"update\",\"saveText\",\"orientation\",\"memory\"]", caps(bridge).toString());
        voice.tts = true;
        voice.listen = true;
        assertEquals("[\"update\",\"saveText\",\"tts\",\"listen\",\"orientation\",\"memory\"]", caps(bridge).toString());
        host.selfUpdate = false;                // a build that must not update itself
        assertEquals("[\"saveText\",\"tts\",\"listen\",\"orientation\",\"memory\"]", caps(bridge).toString());
        llm.available = true;
        assertEquals("[\"saveText\",\"tts\",\"listen\",\"llm\",\"orientation\",\"memory\"]", caps(bridge).toString());
        voice.broken = true;                    // a collaborator that throws is "not available"
        updates.broken = true;
        llm.broken = true;
        assertEquals("[\"saveText\",\"orientation\",\"memory\"]", caps(bridge).toString());
    }

    @Test
    public void memoryAndOrientation() {
        assertEquals("{\"availMb\":900}", bridge.memory());
        assertEquals("landscape", bridge.orientation());
        bridge.setOrientation("PORTRAIT ");
        assertEquals("landscape", bridge.orientation());       // on the main thread, later
        host.runPending();
        assertEquals("portrait", bridge.orientation());
        int before = host.posted;
        bridge.setOrientation("sideways");                        // nonsense: ignored
        bridge.setOrientation(null);
        assertEquals(before, host.posted);
        host.orientation = "???";
        assertEquals("landscape", bridge.orientation());
        host.allowed = false;
        assertEquals("", bridge.memory());
        assertEquals("", bridge.orientation());
        bridge.setOrientation("portrait");
        assertEquals(before, host.posted);
    }

    @Test
    public void aPageThatIsNotTheGameGetsNothing() {
        host.allowed = false;
        updates.available = true;
        voice.tts = true;
        assertEquals(0, bridge.version());
        assertEquals("", bridge.info());
        assertEquals("", bridge.updateState());
        assertEquals("", bridge.ttsVoices());
        assertEquals("", bridge.lastCrash());
        assertFalse(bridge.saveText("a.txt", "text/plain", "x"));
        bridge.checkUpdate();
        bridge.installUpdate();
        bridge.ttsSpeak(1, "hello", "", "en-IN", 1, 1, 1);
        bridge.ttsStop();
        bridge.listenStart(2, "en-IN", true);
        bridge.listenStop();
        bridge.listenAbort();
        llm.available = true;
        assertEquals("", bridge.llmState());
        bridge.llmImport();
        bridge.llmDownload("https://huggingface.co/a/b/resolve/main/c.gguf");
        bridge.llmCancelTask();
        bridge.llmRemove("abcd");
        bridge.llmUse("abcd");
        bridge.llmLoad();
        bridge.llmUnload();
        bridge.llmChat(1, "{\"messages\":[]}");
        bridge.llmStop(1);
        assertEquals(0, host.posted);
        assertTrue(llm.calls.isEmpty());
        assertTrue(voice.calls.isEmpty());
        assertTrue(updates.calls.isEmpty());
        assertEquals(0, host.saves);
        assertEquals("crash note stays for the game", "{\"time\":1}", host.crash);
    }

    @Test
    public void commandsRunOnTheMainThreadAndPassThroughUntouched() {
        String text = "नमस्ते \"there\" </script> \u2028";
        bridge.ttsSpeak(7, text, "hi-in-x-hia-local", "hi-IN", 1.25f, 0.8f, 0.5f);
        assertTrue("nothing runs before the main thread does", voice.calls.isEmpty());
        assertEquals(1, host.pending.size());
        host.runPending();
        assertEquals("speak 7 " + text + " hi-in-x-hia-local hi-IN 1.25 0.8 0.5", voice.calls.get(0));

        bridge.ttsSpeak(8, "x", null, "undefined", Float.NaN, Float.POSITIVE_INFINITY, Float.NEGATIVE_INFINITY);
        bridge.ttsStop();
        bridge.listenStart(3, "en-IN", true);
        bridge.listenStop();
        bridge.listenAbort();
        bridge.checkUpdate();
        bridge.installUpdate();
        host.runPending();
        assertEquals("speak 8 x   1.0 1.0 1.0", voice.calls.get(1));
        assertEquals("stop", voice.calls.get(2));
        assertEquals("listenStart 3 en-IN true", voice.calls.get(3));
        assertEquals("listenStop", voice.calls.get(4));
        assertEquals("listenAbort", voice.calls.get(5));
        assertEquals("[check true, install]", updates.calls.toString());
    }

    @Test
    public void modelCommandsRunOnTheMainThreadInOrderAndPassThroughUntouched() {
        String request = "{\"messages\":[{\"role\":\"user\",\"content\":\"नमस्ते </script> \u2028\"}]}";
        bridge.llmChat(7, request);
        bridge.llmStop(7);
        assertTrue("nothing runs before the main thread does", llm.calls.isEmpty());
        bridge.llmImport();
        bridge.llmDownload("https://hf.co/x/y/blob/main/z.gguf");
        bridge.llmDownload(null);
        bridge.llmCancelTask();
        bridge.llmRemove("m1abcd");
        bridge.llmRemove("undefined");
        bridge.llmUse("m2abcd");
        bridge.llmLoad();
        bridge.llmUnload();
        bridge.llmChat(8, null);
        host.runPending();
        assertEquals("[chat 7 " + request + ", stop 7, import, download https://hf.co/x/y/blob/main/z.gguf, download , "
                + "cancel, remove m1abcd, remove , use m2abcd, load, unload, chat 8 ]", llm.calls.toString());
    }

    @Test
    public void aRequestFarTooLongIsCutJustPastTheLimit() {
        StringBuilder b = new StringBuilder();
        while (b.length() < ModelRules.MAX_REQUEST_CHARS * 2) {
            b.append("0123456789");
        }
        bridge.llmChat(3, b.toString());
        host.runPending();
        assertEquals(1, llm.calls.size());
        assertEquals("chat 3 ".length() + ModelRules.MAX_REQUEST_CHARS + 1, llm.calls.get(0).length());
        assertTrue("still refused as too long",
                ModelRules.WORDS_REQUEST_LONG.equals(ModelRules.requestProblem(llm.calls.get(0).substring(7))));
    }

    @Test
    public void llmState() throws Exception {
        llm.state = "{\"models\":[],\"active\":\"\"}";
        assertEquals(llm.state, bridge.llmState());
        llm.state = null;
        assertEquals(Bridge.LLM_NONE, bridge.llmState());
        llm.state = "x";
        llm.broken = true;
        assertEquals(Bridge.LLM_NONE, bridge.llmState());
        JSONObject none = new JSONObject(Bridge.LLM_NONE);
        assertEquals(0, none.getJSONArray("models").length());
        assertTrue(none.isNull("task"));
        assertTrue(none.isNull("speed"));
        assertFalse(none.getBoolean("busy"));
    }

    @Test
    public void speakWithoutTextDoesNothing() {
        bridge.ttsSpeak(1, null, "", "", 1, 1, 1);
        assertEquals(0, host.posted);
    }

    @Test
    public void updatesOffInThisBuildAreNotPassedOn() {
        host.selfUpdate = false;
        updates.available = true;
        bridge.checkUpdate();
        bridge.installUpdate();
        host.runPending();
        assertTrue(updates.calls.isEmpty());
        assertEquals("{\"state\":\"idle\"}", bridge.updateState());
    }

    @Test
    public void updateState() {
        assertEquals("{\"state\":\"idle\"}", bridge.updateState());       // not available
        updates.available = true;
        updates.state = "{\"state\":\"available\",\"versionCode\":13}";
        assertEquals(updates.state, bridge.updateState());
        updates.state = null;
        assertEquals("{\"state\":\"idle\"}", bridge.updateState());
        updates.state = "x";
        updates.broken = true;
        assertEquals("{\"state\":\"idle\"}", bridge.updateState());
    }

    @Test
    public void voices() {
        assertEquals("[]", bridge.ttsVoices());
        voice.voices = "[{\"name\":\"a\",\"lang\":\"hi-IN\",\"local\":true,\"def\":false}]";
        assertEquals(voice.voices, bridge.ttsVoices());
        voice.voices = "";
        assertEquals("[]", bridge.ttsVoices());
        voice.broken = true;
        assertEquals("[]", bridge.ttsVoices());
    }

    @Test
    public void saveTextCleansTheNameAndChoosesTheKind() {
        assertTrue(bridge.saveText("../evil.apk", "application/vnd.android.package-archive", "x"));
        assertEquals("evil.apk.txt text/plain x", host.lastSave);
        assertTrue(bridge.saveText("vice-world-a.json", "text/html", "{}"));
        assertEquals("vice-world-a.json application/json {}", host.lastSave);
        assertFalse(bridge.saveText("a.txt", "text/plain", null));
        host.saveWorks = false;
        assertFalse(bridge.saveText("a.txt", "text/plain", "x"));
        host.saveThrows = true;
        assertFalse(bridge.saveText("a.txt", "text/plain", "x"));
    }

    @Test
    public void lastCrashIsGivenOnce() {
        assertEquals("{\"time\":1}", bridge.lastCrash());
        assertEquals("", bridge.lastCrash());
        host.crash = null;
        assertEquals("", bridge.lastCrash());
    }

    @Test
    public void restartInfoIsGivenOnceAndOnlyToTheGame() {
        host.restart = "{\"exits\":[]}";
        host.allowed = false;
        assertEquals("", bridge.restartInfo());
        host.allowed = true;
        assertEquals("{\"exits\":[]}", bridge.restartInfo());
        assertEquals("", bridge.restartInfo());
    }

    @Test
    public void notesAreOneShortLineFromTheGameOnly() {
        bridge.note("opened\nthe cast");
        assertEquals("game: opened the cast", host.notes.get(0));
        bridge.note("   ");
        bridge.note(null);
        assertEquals(1, host.notes.size());
        StringBuilder longer = new StringBuilder();
        for (int i = 0; i < 300; i++) {
            longer.append('x');
        }
        bridge.note(longer.toString());
        assertEquals("game: ".length() + Bridge.MAX_NOTE, host.notes.get(1).length());
        host.allowed = false;
        bridge.note("from another page");
        assertEquals(2, host.notes.size());
    }

    // ---------------------------------------------------------------- helpers and stand-ins

    private static JSONArray caps(Bridge b) {
        try {
            return new JSONObject(b.info()).getJSONArray("caps");
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    private static final class FakeHost implements Bridge.Host {
        boolean allowed = true;
        boolean selfUpdate = true;
        boolean saveWorks = true;
        boolean saveThrows;
        int posted;
        int saves;
        String lastSave;
        String crash = "{\"time\":1}";
        String restart = "";
        final java.util.List<String> notes = new java.util.ArrayList<>();
        final List<Runnable> pending = new ArrayList<>();

        void runPending() {
            List<Runnable> now = new ArrayList<>(pending);
            pending.clear();
            for (Runnable r : now) {
                r.run();
            }
        }

        @Override
        public boolean pageAllowed() {
            return allowed;
        }

        @Override
        public void onMain(Runnable r) {
            posted++;
            pending.add(r);
        }

        @Override
        public int versionCode() {
            return 12;
        }

        @Override
        public String versionName() {
            return "1.0.12";
        }

        @Override
        public boolean selfUpdate() {
            return selfUpdate;
        }

        @Override
        public String webViewVersion() {
            return "143.0.7499.34";
        }

        @Override
        public int androidApi() {
            return 34;
        }

        @Override
        public String model() {
            return "SM-S911B";
        }

        @Override
        public boolean saveText(String safeName, String mime, String text) {
            if (saveThrows) {
                throw new IllegalStateException("disk");
            }
            saves++;
            lastSave = safeName + " " + mime + " " + text;
            return saveWorks;
        }

        @Override
        public String takeLastCrash() {
            String c = crash;
            crash = "";
            return c;
        }

        String memory = "{\"availMb\":900}";
        String orientation = "landscape";

        @Override
        public long totalMemMb() {
            return 1234;
        }

        @Override
        public String memoryJson() {
            return memory;
        }

        @Override
        public String takeRestartInfo() {
            String r = restart;
            restart = "";
            return r;
        }

        @Override
        public void note(String what) {
            notes.add(what);
        }

        @Override
        public String orientation() {
            return orientation;
        }

        @Override
        public void setOrientation(String o) {
            orientation = o;
        }
    }

    private static final class FakeUpdates implements Bridge.Updates {
        boolean available;
        boolean broken;
        String state = "{\"state\":\"none\"}";
        final List<String> calls = new ArrayList<>();

        @Override
        public boolean available() {
            if (broken) {
                throw new IllegalStateException();
            }
            return available;
        }

        @Override
        public String stateJson() {
            if (broken) {
                throw new IllegalStateException();
            }
            return state;
        }

        @Override
        public void check(boolean askedByPlayer) {
            calls.add("check " + askedByPlayer);
        }

        @Override
        public void install() {
            calls.add("install");
        }
    }

    private static final class FakeVoice implements Bridge.Voice {
        boolean tts;
        boolean listen;
        boolean broken;
        String voices = "[]";
        final List<String> calls = new ArrayList<>();

        @Override
        public boolean ttsAvailable() {
            if (broken) {
                throw new IllegalStateException();
            }
            return tts;
        }

        @Override
        public boolean listenAvailable() {
            if (broken) {
                throw new IllegalStateException();
            }
            return listen;
        }

        @Override
        public String voicesJson() {
            if (broken) {
                throw new IllegalStateException();
            }
            return voices;
        }

        @Override
        public void speak(int id, String text, String voiceName, String lang, float rate, float pitch, float volume) {
            calls.add("speak " + id + " " + text + " " + voiceName + " " + lang + " " + rate + " " + pitch + " " + volume);
        }

        @Override
        public void stopSpeaking() {
            calls.add("stop");
        }

        @Override
        public void listenStart(int id, String lang, boolean interim) {
            calls.add("listenStart " + id + " " + lang + " " + interim);
        }

        @Override
        public void listenStop() {
            calls.add("listenStop");
        }

        @Override
        public void listenAbort() {
            calls.add("listenAbort");
        }
    }

    private static final class FakeLlm implements Bridge.Llm {
        boolean available;
        boolean broken;
        String state = Bridge.LLM_NONE;
        final List<String> calls = new ArrayList<>();

        @Override
        public boolean available() {
            if (broken) {
                throw new IllegalStateException();
            }
            return available;
        }

        @Override
        public String stateJson() {
            if (broken) {
                throw new IllegalStateException();
            }
            return state;
        }

        @Override
        public void importFile() {
            calls.add("import");
        }

        @Override
        public void download(String url) {
            calls.add("download " + url);
        }

        @Override
        public void cancelTask() {
            calls.add("cancel");
        }

        @Override
        public void remove(String id) {
            calls.add("remove " + id);
        }

        @Override
        public void use(String id) {
            calls.add("use " + id);
        }

        @Override
        public void load() {
            calls.add("load");
        }

        @Override
        public void unload() {
            calls.add("unload");
        }

        @Override
        public void chat(int id, String requestJson) {
            calls.add("chat " + id + " " + requestJson);
        }

        @Override
        public void stop(int id) {
            calls.add("stop " + id);
        }
    }

    /** The same answers as this step's Updater placeholder (which needs an Activity to be built). */
    private static final class PlaceholderUpdates implements Bridge.Updates {
        @Override
        public boolean available() {
            return false;
        }

        @Override
        public String stateJson() {
            return "{\"state\":\"idle\"}";
        }

        @Override
        public void check(boolean askedByPlayer) {
        }

        @Override
        public void install() {
        }
    }

    /** The same answers as this step's Speech placeholder. */
    private static final class PlaceholderVoice implements Bridge.Voice {
        @Override
        public boolean ttsAvailable() {
            return false;
        }

        @Override
        public boolean listenAvailable() {
            return false;
        }

        @Override
        public String voicesJson() {
            return "[]";
        }

        @Override
        public void speak(int id, String text, String voiceName, String lang, float rate, float pitch, float volume) {
        }

        @Override
        public void stopSpeaking() {
        }

        @Override
        public void listenStart(int id, String lang, boolean interim) {
        }

        @Override
        public void listenStop() {
        }

        @Override
        public void listenAbort() {
        }
    }
}
