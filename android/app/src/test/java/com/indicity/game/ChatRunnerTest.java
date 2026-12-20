package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;

/** The chat rules with a pretend engine: one at a time, exactly one end, loading first. */
public class ChatRunnerTest {

    private static final String REQ = "{\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}";

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private FakeEngine engine;
    private final List<Runnable> queue = new ArrayList<>();
    private final List<JSONObject> events = new ArrayList<>();
    private final List<String> busyAtEnd = new ArrayList<>();
    private int changes;
    private boolean rejecting;
    private ChatRunner runner;
    private String path;
    private String path2;

    @Before
    public void setUp() throws IOException {
        path = tmp.newFile("m1aaaa.gguf").getAbsolutePath();
        path2 = tmp.newFile("m2bbbb.gguf").getAbsolutePath();
        engine = new FakeEngine();
        Executor engineThread = r -> {
            if (rejecting) {
                throw new RejectedExecutionException();
            }
            queue.add(r);
        };
        runner = new ChatRunner(engine, new ChatRunner.Out() {
            @Override
            public void event(JSONObject detail) {
                events.add(detail);
                String ev = detail.optString("ev");
                if (ev.equals("done") || ev.equals("error")) {
                    busyAtEnd.add(ev + " busy=" + runner.busy());
                }
            }

            @Override
            public void changed() {
                changes++;
            }
        }, engineThread, 560);
    }

    private void runEngine() {
        while (!queue.isEmpty()) {
            queue.remove(0).run();
        }
    }

    private List<String> evs(int id) {
        List<String> out = new ArrayList<>();
        for (JSONObject e : events) {
            if (e.optInt("id", -1) == id) {
                assertEquals("llm", e.optString("type"));
                out.add(e.optString("ev"));
            }
        }
        return out;
    }

    private JSONObject last(int id, String ev) {
        JSONObject found = null;
        for (JSONObject e : events) {
            if (e.optInt("id", -1) == id && ev.equals(e.optString("ev"))) {
                found = e;
            }
        }
        return found;
    }

    private static int ends(List<String> evs) {
        int n = 0;
        for (String e : evs) {
            if (e.equals("done") || e.equals("error")) {
                n++;
            }
        }
        return n;
    }

    // ---------------------------------------------------------------- the normal way

    @Test
    public void aChatLoadsTheModelFirstThenStreamsThenEnds() throws Exception {
        runner.chat(7, REQ, "m1aaaa", path, null);
        assertTrue("busy at once", runner.engineState().busy);
        assertTrue("nothing runs before the engine thread does", events.isEmpty());
        runEngine();
        assertEquals("[load-start, load, progress, progress, delta, delta, done]", evs(7).toString());
        assertEquals("CPU, 2 cores", last(7, "load").getString("how"));
        JSONObject p = last(7, "progress");
        assertEquals(20, p.getInt("processed"));
        assertEquals(20, p.getInt("total"));
        assertEquals(5, p.getInt("cached"));
        assertEquals("Hel", events.get(4).getString("text"));
        assertEquals(12, last(7, "done").getJSONObject("timings").getInt("predicted_n"));
        assertEquals("[done busy=false]", busyAtEnd.toString());
        ModelState.Engine s = runner.engineState();
        assertFalse(s.busy);
        assertEquals("m1aaaa", s.loaded);
        assertEquals("the engine's words after the answer", "CPU, 2 cores · cache q8_0 K + f16 V, 6144 · 515 MB", s.how);
        assertTrue(s.speed.contains("predicted_n"));
        assertEquals(REQ, engine.lastRequest);
        assertTrue(changes > 0);

        // The same model again: no loading.
        runner.chat(8, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("[progress, progress, delta, delta, done]", evs(8).toString());
        assertEquals(1, engine.loads);

        // Another model: loaded first.
        runner.chat(9, REQ, "m2bbbb", path2, null);
        runEngine();
        assertEquals("load-start", evs(9).get(0));
        assertEquals("m2bbbb", runner.engineState().loaded);
    }

    @Test
    public void aSecondChatWhileOneRunsIsBusy() {
        runner.chat(1, REQ, "m1aaaa", path, null);
        runner.chat(2, REQ, "m1aaaa", path, null);
        assertEquals("[error]", evs(2).toString());
        assertEquals("busy", last(2, "error").optString("message"));
        runEngine();
        assertEquals(1, ends(evs(1)));
        assertEquals("done", evs(1).get(evs(1).size() - 1));
        runner.chat(3, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("free again after the end", "done", evs(3).get(evs(3).size() - 1));
    }

    // ---------------------------------------------------------------- refused at once

    @Test
    public void refusalsEndAtOnceWithPlainWords() {
        runner.chat(1, REQ, null, null, null);
        runner.chat(2, "{broken", "m1aaaa", path, null);
        runner.chat(3, REQ, "m1aaaa", path, ModelRules.WORDS_NO_ENGINE);
        runner.chat(4, null, "m1aaaa", path, null);
        assertTrue("nothing reached the engine", queue.isEmpty());
        assertEquals(ModelRules.WORDS_NO_MODEL, last(1, "error").optString("message"));
        assertEquals(ModelRules.WORDS_REQUEST, last(2, "error").optString("message"));
        assertEquals(ModelRules.WORDS_NO_ENGINE, last(3, "error").optString("message"));
        assertEquals(ModelRules.WORDS_REQUEST, last(4, "error").optString("message"));
        for (int id = 1; id <= 4; id++) {
            assertEquals("[error]", evs(id).toString());
        }
        assertFalse(runner.busy());
    }

    @Test
    public void anEngineThreadThatIsGoneStillEndsTheChat() {
        rejecting = true;
        runner.chat(5, REQ, "m1aaaa", path, null);
        assertEquals("[error]", evs(5).toString());
        assertFalse(runner.busy());
    }

    // ---------------------------------------------------------------- failures

    @Test
    public void aModelThatDoesNotLoadEndsWithItsWords() {
        engine.loadFails = "Not enough memory for this model";
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("[load-start, error]", evs(1).toString());
        assertEquals("Not enough memory for this model", last(1, "error").optString("message"));
        assertEquals("Not enough memory for this model", runner.engineState().loadError);
        assertEquals("", runner.engineState().loaded);
        assertFalse(runner.engineState().loading);

        engine.loadFails = null;
        runner.chat(2, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("done", evs(2).get(evs(2).size() - 1));
        assertEquals("", runner.engineState().loadError);
    }

    @Test
    public void aMissingFileIsSaidPlainly() {
        runner.chat(1, REQ, "gone1234", new File(tmp.getRoot(), "gone1234.gguf").getAbsolutePath(), null);
        runEngine();
        assertEquals("[load-start, error]", evs(1).toString());
        assertEquals(ModelRules.WORDS_MISSING, last(1, "error").optString("message"));
        assertEquals(0, engine.loads);
    }

    @Test
    public void anyEngineFailureStillEndsTheChatOnce() {
        engine.chatThrows = new IllegalStateException("native");
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals(1, ends(evs(1)));
        assertEquals(ModelRules.WORDS_ENGINE, last(1, "error").optString("message"));

        engine.chatThrows = new UnsatisfiedLinkError("no lib");
        runner.chat(2, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals(1, ends(evs(2)));
        assertEquals(ModelRules.WORDS_ENGINE, last(2, "error").optString("message"));

        engine.chatThrows = null;
        engine.chatFails = "The model's answer could not be read";
        runner.chat(3, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("The model's answer could not be read", last(3, "error").optString("message"));
        assertEquals("[error busy=false, error busy=false, error busy=false]", busyAtEnd.toString());
    }

    @Test
    public void aReadAheadDoesNotReplaceTheLastAnswersSpeed() throws Exception {
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        String real = runner.engineState().speed;
        assertTrue(real.contains("\"predicted_n\":12"));
        engine.timings = "{\"prompt_n\":19,\"predicted_n\":1,\"prompt_per_second\":11}";
        runner.chat(2, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("the page still hears the read-ahead's own numbers", 1, last(2, "done").getJSONObject("timings").getInt("predicted_n"));
        assertEquals(real, runner.engineState().speed);
    }

    @Test
    public void brokenTimingsStillGiveDone() throws Exception {
        engine.timings = "not json";
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals(0, last(1, "done").getJSONObject("timings").length());
        assertEquals("", runner.engineState().speed);
    }

    // ---------------------------------------------------------------- stopping

    @Test
    public void aStoppedChatEndsWithDone() {
        engine.stopAfterFirstPiece = true;
        runner.chat(4, REQ, "m1aaaa", path, null);
        engine.onFirstPiece = () -> runner.stop(4);
        runEngine();
        assertEquals("[load-start, load, progress, progress, delta, done]", evs(4).toString());
        assertTrue(engine.sawStop);
    }

    @Test
    public void stoppedBeforeItBeganIsDoneWithoutAskingTheEngine() throws Exception {
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        int chats = engine.chats;
        runner.chat(2, REQ, "m1aaaa", path, null);
        runner.stop(99);                        // not this one
        runner.stop(2);
        runEngine();
        assertEquals("[done]", evs(2).toString());
        assertEquals(chats, engine.chats);
        assertEquals(0, last(2, "done").getJSONObject("timings").length());
    }

    @Test
    public void stopAny() {
        runner.chat(1, REQ, "m1aaaa", path, null);
        runner.stopAny();
        runEngine();
        assertEquals("done", evs(1).get(evs(1).size() - 1));
    }

    // ---------------------------------------------------------------- memory

    @Test
    public void theSizesAndWordsFollowTheEngine() {
        assertFalse(runner.held());
        runner.load("m1aaaa", path, null);
        runEngine();
        assertTrue(runner.held());
        assertEquals("[343, 70]", java.util.Arrays.toString(runner.memoryMb()));
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("after a talk that made it grow", "[515, 100]", java.util.Arrays.toString(runner.memoryMb()));
        assertTrue(runner.engineState().how.contains("6144 · 515 MB"));
        runner.unload();
        runEngine();
        assertFalse(runner.held());
        assertEquals("[0, 0]", java.util.Arrays.toString(runner.memoryMb()));
    }

    @Test
    public void anEngineThatLetGoIsSeenAsUnloaded() {
        runner.load("m1aaaa", path, null);
        runEngine();
        engine.dropOnChat = true;
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("error", evs(1).get(evs(1).size() - 1));
        assertEquals("", runner.engineState().loaded);
        assertFalse(runner.held());
    }

    @Test
    public void stoppedForMemoryEndsWithTheMemoryError() {
        engine.stopAfterFirstPiece = true;
        engine.onFirstPiece = runner::stopForMemory;
        runner.chat(1, REQ, "m1aaaa", path, null);
        runEngine();
        assertTrue(engine.sawStop);
        List<String> e = evs(1);
        assertEquals("error", e.get(e.size() - 1));
        assertEquals(ModelRules.WORDS_MEMORY, events.get(events.size() - 1).optString("message"));
        assertFalse(runner.busy());
    }

    @Test
    public void stopForMemoryWithoutAnAnswerDoesNothing() {
        runner.stopForMemory();
        assertTrue(events.isEmpty());
    }

    // ---------------------------------------------------------------- load and unload

    @Test
    public void loadAndUnloadInTheBackground() {
        runner.load("m1aaaa", path, null);
        runEngine();
        assertEquals("m1aaaa", runner.engineState().loaded);
        runner.load("m1aaaa", path, null);
        runEngine();
        assertEquals("loaded already: not again", 1, engine.loads);
        runner.unload();
        runEngine();
        assertEquals("", runner.engineState().loaded);
        assertFalse(engine.loaded());
        assertTrue("no events for a chat", events.isEmpty());

        runner.load(null, null, null);
        assertEquals(ModelRules.WORDS_NO_MODEL, runner.engineState().loadError);
        runner.load("m1aaaa", path, ModelRules.WORDS_NO_ENGINE);
        assertEquals(ModelRules.WORDS_NO_ENGINE, runner.engineState().loadError);
        assertTrue(queue.isEmpty());
    }

    @Test
    public void unloadIfLetsGoOfThatFileOnly() {
        runner.load("m1aaaa", path, null);
        runEngine();
        List<String> after = new ArrayList<>();
        runner.unloadIf(path2, () -> after.add("other"));
        runEngine();
        assertTrue("another file: still loaded", engine.loaded());
        runner.unloadIf(path, () -> after.add("this"));
        runEngine();
        assertFalse(engine.loaded());
        assertEquals("[other, this]", after.toString());
        rejecting = true;
        runner.unloadIf(path, () -> after.add("at once"));
        assertEquals("[other, this, at once]", after.toString());
    }

    @Test
    public void unloadWaitsForTheRunningChat() {
        runner.chat(1, REQ, "m1aaaa", path, null);
        runner.unload();
        runEngine();
        assertEquals("done", evs(1).get(evs(1).size() - 1));
        assertFalse(engine.loaded());
        assertEquals("", runner.engineState().loaded);
    }

    // ---------------------------------------------------------------- the pretend engine

    // ---------------------------------------------------------------- 📉 room for the model

    @Test
    public void noRoomForTheModelMeansNoLoadAndPlainWordsForThePage() throws Exception {
        List<String> asked = new ArrayList<>();
        final String[] refuse = {"Not enough free memory for your model right now: the game's 3D is using about 5.4 GB"};
        final int[] budgets = {0};
        ChatRunner r2 = new ChatRunner(engine, new ChatRunner.Out() {
            @Override
            public void event(JSONObject detail) {
                events.add(detail);
            }

            @Override
            public void changed() {
                changes++;
            }
        }, queue::add, new ChatRunner.Memory() {
            @Override
            public int kvBudgetMb() {
                budgets[0]++;
                return 560;
            }

            @Override
            public String refuseLoad(long fileBytes, int lastKvMb, int lastWorkMb) {
                asked.add(fileBytes + "/" + lastKvMb + "/" + lastWorkMb);
                return refuse[0];
            }
        });
        r2.chat(30, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("[load-start, error]", evs(30).toString());
        JSONObject e = last(30, "error");
        assertEquals(refuse[0], e.getString("message"));
        assertTrue("the page is told it was memory", e.optBoolean("memory"));
        assertEquals("never loaded", 0, engine.loads);
        assertEquals(0, budgets[0]);
        assertFalse(r2.busy());
        assertFalse(r2.held());
        assertEquals(refuse[0], r2.engineState().loadError);
        // room again: it loads, with the budget asked at this load
        refuse[0] = null;
        r2.chat(31, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("done", evs(31).get(evs(31).size() - 1));
        assertEquals(1, engine.loads);
        assertEquals(1, budgets[0]);
        assertEquals("before the first load the sizes are not known", "0/0/0", asked.get(0));
        // the next load is checked with the sizes this one had
        r2.unload();
        runEngine();
        r2.chat(32, REQ, "m1aaaa", path, null);
        runEngine();
        assertEquals("the sizes after the last answer (its context grew)", "0/515/100", asked.get(asked.size() - 1));
    }

    private static final class FakeEngine implements ChatRunner.Engine {
        String loadedPath;
        int loads;
        int chats;
        String loadFails;
        String chatFails;
        Throwable chatThrows;
        String timings = "{\"prompt_n\":20,\"predicted_n\":12,\"predicted_per_second\":9.5}";
        String lastRequest;
        boolean stopAfterFirstPiece;
        boolean sawStop;
        Runnable onFirstPiece;

        String how = "";
        int[] mem = {0, 0};
        boolean dropOnChat;               // the engine let the model go during the answer (no memory to grow)

        @Override
        public String load(String p, int nCtx, int maxCtx, int kvBudgetMb) throws IOException {
            assertEquals(4096, nCtx);
            assertEquals(6144, maxCtx);
            assertEquals(560, kvBudgetMb);
            loadedPath = null;
            if (loadFails != null) {
                throw new IOException(loadFails);
            }
            loads++;
            loadedPath = p;
            how = "CPU, 2 cores · cache q8_0 K + f16 V, 4096 · 343 MB";
            mem = new int[] {343, 70};
            return "CPU, 2 cores";
        }

        @Override
        public String how() {
            return loadedPath == null ? "" : how;
        }

        @Override
        public int[] memoryMb() {
            return loadedPath == null ? new int[] {0, 0} : mem;
        }

        @Override
        public void unload() {
            loadedPath = null;
        }

        @Override
        public boolean loaded() {
            return loadedPath != null;
        }

        @Override
        public String loadedPath() {
            return loadedPath;
        }

        @Override
        public String chat(String requestJson, LlmEngine.Sink sink, AtomicBoolean stop) throws IOException {
            chats++;
            lastRequest = requestJson;
            if (chatThrows instanceof RuntimeException) {
                throw (RuntimeException) chatThrows;
            }
            if (chatThrows instanceof Error) {
                throw (Error) chatThrows;
            }
            if (chatFails != null) {
                throw new IOException(chatFails);
            }
            if (dropOnChat) {
                loadedPath = null;
                throw new IOException("Not enough memory for this model");
            }
            // the context grew for this talk
            how = "CPU, 2 cores · cache q8_0 K + f16 V, 6144 · 515 MB";
            mem = new int[] {515, 100};
            sink.progress(12, 20, 5);
            sink.progress(20, 20, 5);
            sink.delta("Hel");
            if (onFirstPiece != null) {
                onFirstPiece.run();
            }
            if (stopAfterFirstPiece && stop.get()) {
                sawStop = true;
                return timings;
            }
            sink.delta("");                     // empty pieces are not sent
            sink.delta("lo");
            return timings;
        }
    }
}
