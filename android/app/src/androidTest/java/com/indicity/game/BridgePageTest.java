package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.webkit.WebView;

import androidx.test.core.app.ActivityScenario;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Runs on a phone or an emulator (debug build): starts the app with its bundled test page
 * (src/debug/assets/bridge-test.html), which calls window.IndiApp from JavaScript and reports
 * through document.title. Also checks that the model engine is offered where the app has it, that
 * app-to-page events arrive whole, that a rebuild after
 * Android closed the page is reported once through lastCrash(), and that the bridge answers
 * nothing to a page that is not the game.
 */
@RunWith(AndroidJUnit4.class)
public class BridgePageTest {

    private static final long WAIT_MS = 60_000;

    /** Text that would break out of a script built by gluing strings. Must match bridge-test.html. */
    static final String TRICKY = "quote \" apostrophe ' backslash \\ </script> \u2028 \u2029 line\nbreak \u0000 "
            + "\ud83c\udf06 ${x} `tick`";

    @Test
    public void bridgeWorksFromThePage() throws Exception {
        Intent intent = new Intent(ApplicationProvider.getApplicationContext(), MainActivity.class)
                .putExtra(MainActivity.EXTRA_TEST_PAGE, true);
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(intent)) {
            // 1. The page's own checks, then the event sent from here.
            waitForTitle(scenario, "READY");
            sendSelfTest(scenario);
            waitForTitle(scenario, "PASS");

            // 1b. The model engine is offered on the phones the app has it for (arm64; x86_64 in
            //     debug builds, for the emulator), and llmState() is JSON.
            String primary = Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "";
            String caps = evaluate(scenario, "JSON.stringify(JSON.parse(IndiApp.info()).caps)");
            if ("arm64-v8a".equals(primary) || "x86_64".equals(primary)) {
                assertTrue("caps without llm on " + primary + ": " + caps, caps.contains("\\\"llm\\\""));
            }
            String state = evaluate(scenario, "(function(){var s=JSON.parse(IndiApp.llmState());"
                    + "return Array.isArray(s.models)&&typeof s.busy==='boolean'?'ok':'bad';})()");
            assertEquals("\"ok\"", state);

            // 2. Android closes the page's process: the app builds a new view, loads the page
            //    again, and lastCrash() tells the new page once.
            scenario.onActivity(a -> {
                WebView dead = a.currentWebView();
                assertNotNull(dead);
                a.onRendererGone(dead, false, 0);
            });
            waitForTitle(scenario, "READY crash");
            sendSelfTest(scenario);
            waitForTitle(scenario, "PASS crash");

            // 3. A page that is not the game gets nothing from the bridge.
            scenario.onActivity(a -> a.currentWebView().loadUrl("about:blank"));
            waitFor(scenario, "about:blank", a -> a.currentWebView() == null ? null : a.currentWebView().getUrl());
            SystemClock.sleep(500);
            String answer = evaluate(scenario,
                    "(function(){var b=window.IndiApp;if(!b)return 'none';"
                            + "return [b.version(),b.info(),b.lastCrash(),b.updateState(),b.ttsVoices(),"
                            + "b.saveText('x.txt','text/plain','x'),b.llmState()].join('|');})()");
            assertEquals("\"0|||||false|\"", answer);
        }
    }

    private static void sendSelfTest(ActivityScenario<MainActivity> scenario) {
        scenario.onActivity(a -> a.pageEvents().send(
                PageEvents.detail("selftest", "text", TRICKY, "n", 7, "yes", true)));
    }

    private interface Read {
        String read(MainActivity a);
    }

    private static void waitForTitle(ActivityScenario<MainActivity> scenario, String want) {
        waitFor(scenario, want, a -> a.currentWebView() == null ? null : a.currentWebView().getTitle());
    }

    private static void waitFor(ActivityScenario<MainActivity> scenario, String want, Read read) {
        long end = SystemClock.uptimeMillis() + WAIT_MS;
        String last = null;
        while (SystemClock.uptimeMillis() < end) {
            AtomicReference<String> now = new AtomicReference<>();
            scenario.onActivity(a -> now.set(read.read(a)));
            last = now.get();
            if (want.equals(last)) {
                return;
            }
            if (last != null && last.startsWith("FAIL")) {
                fail("the test page says: " + last);
            }
            SystemClock.sleep(200);
        }
        fail("waited for \"" + want + "\", the page shows \"" + last + "\"");
    }

    private static String evaluate(ActivityScenario<MainActivity> scenario, String js) throws InterruptedException {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(a -> a.currentWebView().evaluateJavascript(js, value -> {
            result.set(value);
            done.countDown();
        }));
        assertTrue("the page did not answer", done.await(WAIT_MS, TimeUnit.MILLISECONDS));
        return result.get();
    }
}
