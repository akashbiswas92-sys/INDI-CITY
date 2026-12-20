package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Runs on a phone or an emulator (debug build): the native model engine (LlmEngine, llama.cpp).
 *
 * Always: the engine's libraries load on an arm64 or x86_64 device and find a CPU backend.
 * With a test model only, given as an instrumentation argument (skipped without it):
 *   ./gradlew connectedDebugAndroidTest \
 *     -Pandroid.testInstrumentationRunnerArguments.llmModel=/data/local/tmp/tiny.gguf
 * (a small GGUF chat model pushed there with adb, e.g. SmolLM2-135M-Instruct): it is loaded and
 * gives a short answer, the second request reuses the first one's memory, and the stop flag works.
 */
@RunWith(AndroidJUnit4.class)
public class LlmEngineTest {

    private static Context target() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }

    private static boolean engineAbi() {
        List<String> abis = Arrays.asList(Build.SUPPORTED_ABIS);
        return abis.contains("arm64-v8a") || abis.contains("x86_64");
    }

    @Test
    public void engineLoadsOnThisDevice() {
        Assume.assumeTrue("not an arm64 or x86_64 device", engineAbi());
        assertTrue("the native engine's libraries load and find a CPU backend", LlmEngine.available(target()));
        // the answer is kept
        assertTrue(LlmEngine.available(target()));
    }

    @Test
    public void refusesWhatIsNotAModel() throws Exception {
        Assume.assumeTrue(engineAbi());
        File notModel = new File(target().getCacheDir(), "not-a-model.gguf");
        try (OutputStream out = new FileOutputStream(notModel)) {
            out.write("this is not a model".getBytes("UTF-8"));
        }
        LlmEngine engine = new LlmEngine(target());
        try {
            engine.load(notModel.getAbsolutePath(), 512);
            fail("a text file was loaded as a model");
        } catch (IOException e) {
            assertEquals("This file is not a model the engine can read", e.getMessage());
        } finally {
            //noinspection ResultOfMethodCallIgnored
            notModel.delete();
        }
        assertFalse(engine.loaded());
        try {
            engine.chat("{}", null, new AtomicBoolean());
            fail("chat without a model");
        } catch (IOException e) {
            assertEquals("No model is loaded", e.getMessage());
        }
    }

    @Test
    public void answersWithATestModel() throws Exception {
        Bundle args = InstrumentationRegistry.getArguments();
        String given = args.getString("llmModel");
        Assume.assumeTrue("no test model given (instrumentation argument llmModel)", given != null && !given.isEmpty());
        Assume.assumeTrue(engineAbi());
        File model = readable(given);

        LlmEngine engine = new LlmEngine(target());
        try {
            String how = engine.load(model.getAbsolutePath(), 1024);
            assertTrue("where it runs: " + how, how.startsWith("CPU, "));
            assertTrue(engine.loaded());
            assertEquals(model.getAbsolutePath(), engine.loadedPath());

            String request = "{\"messages\":[{\"role\":\"system\",\"content\":\"You are Mira, a friendly baker in Indi City. "
                    + "The bakery sells bread, cakes and tea and opens at seven.\"},"
                    + "{\"role\":\"user\",\"content\":\"Hello! What do you sell?\"}],"
                    + "\"temperature\":0,\"max_tokens\":16}";
            Collect first = new Collect();
            JSONObject t1 = new JSONObject(engine.chat(request, first, new AtomicBoolean()));
            String answer = first.text.toString();
            assertFalse("an answer came", answer.trim().isEmpty());
            assertTrue(t1.getInt("predicted_n") > 0 && t1.getInt("predicted_n") <= 16);
            assertEquals(0, t1.getInt("cache_n"));
            assertTrue("progress was reported", first.progressCalls > 0);
            assertEquals(first.lastTotal, first.lastProcessed);

            // the same request again: read from memory, except the last token
            Collect again = new Collect();
            JSONObject t2 = new JSONObject(engine.chat(request, again, new AtomicBoolean()));
            assertEquals(1, t2.getInt("prompt_n"));
            assertEquals(first.lastTotal - 1, t2.getInt("cache_n"));
            assertEquals("greedy: the same answer", answer, again.text.toString());

            // the stop flag, set after the first piece: the call ends normally, soon
            AtomicBoolean stop = new AtomicBoolean();
            Collect stopped = new Collect() {
                @Override
                public void delta(String piece) {
                    super.delta(piece);
                    stop.set(true);
                }
            };
            String counting = "{\"messages\":[{\"role\":\"user\",\"content\":\"Count from 1 to 100.\"}],\"temperature\":0,\"max_tokens\":100}";
            JSONObject t3 = new JSONObject(engine.chat(counting, stopped, stop));
            assertTrue("stopped soon: " + t3, t3.getInt("predicted_n") <= 4);
            assertEquals("nothing after the stop", 1, stopped.pieces.size());

            engine.unload();
            assertFalse(engine.loaded());
        } finally {
            engine.unload();
        }
    }

    /** The model where this app can read it: as given, or copied into the app's cache by the shell. */
    private static File readable(String path) throws IOException {
        File given = new File(path);
        try (InputStream in = new FileInputStream(given)) {
            byte[] magic = new byte[4];
            if (in.read(magic) == 4) {
                return given;
            }
        } catch (IOException | SecurityException e) {
            // the app may not read /data/local/tmp: the shell copies it below
        }
        File copy = new File(target().getCacheDir(), "llm-test-model.gguf");
        ParcelFileDescriptor pfd = InstrumentationRegistry.getInstrumentation().getUiAutomation()
                .executeShellCommand("cat " + path);
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(pfd);
             OutputStream out = new FileOutputStream(copy)) {
            byte[] buf = new byte[1 << 16];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
        }
        assertTrue("the test model could not be read from " + path, copy.length() > 1024);
        return copy;
    }

    private static class Collect implements LlmEngine.Sink {
        final StringBuilder text = new StringBuilder();
        final List<String> pieces = new ArrayList<>();
        int progressCalls;
        int lastProcessed;
        int lastTotal;

        @Override
        public void progress(int processed, int total, int cached) {
            progressCalls++;
            lastProcessed = processed;
            lastTotal = total;
        }

        @Override
        public void delta(String piece) {
            assertFalse("no empty pieces", piece.isEmpty());
            pieces.add(piece);
            text.append(piece);
        }
    }
}
