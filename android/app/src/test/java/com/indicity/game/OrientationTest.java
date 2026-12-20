package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import android.content.pm.ActivityInfo;

import org.junit.Test;

/** The way the screen is held: landscape unless portrait was chosen. */
public class OrientationTest {

    @Test
    public void landscapeUnlessPortraitWasChosen() {
        assertEquals("landscape", Orientation.saved(null));
        assertEquals("landscape", Orientation.saved("upside down"));
        assertEquals("portrait", Orientation.saved("portrait"));
        assertEquals("portrait", Orientation.saved(" Portrait "));
        assertEquals("landscape", Orientation.saved("LANDSCAPE"));
    }

    @Test
    public void onlyTheTwoWords() {
        assertNull(Orientation.clean(null));
        assertNull(Orientation.clean(""));
        assertNull(Orientation.clean("sensor"));
        assertEquals("portrait", Orientation.clean("portrait"));
    }

    @Test
    public void eitherSideUp() {
        assertEquals(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE, Orientation.requested("landscape"));
        assertEquals(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE, Orientation.requested(null));
        assertEquals(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT, Orientation.requested("portrait"));
    }
}
