package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class WebViewVersionTest {

    @Test
    public void major() {
        assertEquals(143, WebViewVersion.major("143.0.7499.34"));
        assertEquals(120, WebViewVersion.major(" 120.0.6099.230 "));
        assertEquals(99, WebViewVersion.major("99"));
        assertEquals(-1, WebViewVersion.major(null));
        assertEquals(-1, WebViewVersion.major(""));
        assertEquals(-1, WebViewVersion.major("beta"));
    }

    @Test
    public void tooOld() {
        assertEquals(120, WebViewVersion.MIN_MAJOR);
        assertTrue(WebViewVersion.tooOld(false, null));
        assertTrue(WebViewVersion.tooOld(false, "143.0.7499.34"));
        assertTrue(WebViewVersion.tooOld(true, "119.0.6045.193"));
        assertTrue(WebViewVersion.tooOld(true, "83.0.4103.106"));
        assertFalse(WebViewVersion.tooOld(true, "120.0.6099.230"));
        assertFalse(WebViewVersion.tooOld(true, "143.0.7499.34"));
        // A name that cannot be read is given a try rather than blocking the game.
        assertFalse(WebViewVersion.tooOld(true, null));
        assertFalse(WebViewVersion.tooOld(true, "dev"));
    }
}
