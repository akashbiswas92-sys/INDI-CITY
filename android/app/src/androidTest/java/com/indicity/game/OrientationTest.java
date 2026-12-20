package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.SystemClock;
import android.webkit.WebChromeClient;

import androidx.test.core.app.ActivityScenario;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Runs on a phone or an emulator: the app holds the screen in landscape from the start; a page's
 * file picker (the app's own, inside the game's screen) does not turn it, and always answers;
 * 📱 Portrait from the page turns it and is kept for the next start.
 */
@RunWith(AndroidJUnit4.class)
public class OrientationTest {

    private Context context;

    @Before
    public void clean() {
        context = ApplicationProvider.getApplicationContext();
        context.getSharedPreferences(Orientation.PREFS, Context.MODE_PRIVATE).edit().clear().commit();
    }

    @After
    public void cleanAfter() {
        context.getSharedPreferences(Orientation.PREFS, Context.MODE_PRIVATE).edit().clear().commit();
    }

    private Intent testPage() {
        return new Intent(context, MainActivity.class).putExtra(MainActivity.EXTRA_TEST_PAGE, true);
    }

    private static int requested(ActivityScenario<MainActivity> s) {
        AtomicInteger o = new AtomicInteger();
        s.onActivity(a -> o.set(a.getRequestedOrientation()));
        return o.get();
    }

    @Test
    public void landscapeFromTheStartAndThroughAFilePicker() {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(testPage())) {
            assertEquals(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE, requested(s));

            AtomicReference<Uri[]> answer = new AtomicReference<>(new Uri[0]);
            AtomicBoolean open = new AtomicBoolean();
            s.onActivity(a -> {
                a.chromeClient().onShowFileChooser(a.currentWebView(), answer::set, new Params(new String[] {".glb,.gltf"}));
                open.set(a.filePicker().isOpen());
            });
            assertTrue("the app's own picker is open", open.get());
            SystemClock.sleep(1500);            // it reads its folders in the background
            assertEquals("a picker does not turn the screen", ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE, requested(s));
            s.onActivity(a -> {
                a.filePicker().back();          // Back: closed, nothing picked
                open.set(a.filePicker().isOpen());
            });
            assertFalse(open.get());
            assertNull("the page heard: nothing picked", answer.get());
            assertEquals(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE, requested(s));
        }
    }

    @Test
    public void portraitIsChosenAndKept() {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(testPage())) {
            AtomicReference<String> o = new AtomicReference<>();
            // as the game's 📱 Portrait does (asked again until the page is there: the bridge
            // answers only the game's own page, or this test page)
            long end = SystemClock.uptimeMillis() + 30_000;
            while (SystemClock.uptimeMillis() < end && requested(s) != ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT) {
                s.onActivity(a -> {
                    if (a.currentWebView() != null) {
                        a.currentWebView().evaluateJavascript("window.IndiApp&&IndiApp.setOrientation('portrait')", null);
                    }
                });
                SystemClock.sleep(1000);
            }
            assertEquals(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT, requested(s));
            o.set(context.getSharedPreferences(Orientation.PREFS, Context.MODE_PRIVATE).getString(Orientation.KEY, ""));
            assertEquals("portrait", o.get());
        }
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(testPage())) {
            assertEquals("kept for the next start", ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT, requested(s));
        }
    }

    /** What a page's &lt;input type=file accept=…&gt; hands the app. */
    private static final class Params extends WebChromeClient.FileChooserParams {
        private final String[] accept;

        Params(String[] accept) {
            this.accept = accept;
        }

        @Override
        public int getMode() {
            return MODE_OPEN;
        }

        @Override
        public String[] getAcceptTypes() {
            return accept;
        }

        @Override
        public boolean isCaptureEnabled() {
            return false;
        }

        @Override
        public CharSequence getTitle() {
            return null;
        }

        @Override
        public String getFilenameHint() {
            return null;
        }

        @Override
        public Intent createIntent() {
            return new Intent(Intent.ACTION_GET_CONTENT);
        }
    }
}
