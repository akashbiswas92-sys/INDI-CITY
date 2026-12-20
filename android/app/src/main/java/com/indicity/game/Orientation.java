package com.indicity.game;

import android.content.pm.ActivityInfo;

/**
 * Which way the game is held. The app owns it, never the page's "full screen": landscape (either
 * side up, as the phone is turned) from the very start, or portrait when the player chooses it in
 * the game (📱 Portrait). Kept for the next start. Nothing else (pickers, dialogs, the keyboard,
 * a page that was started again) changes it. Plain Java, unit tested.
 */
final class Orientation {

    static final String LANDSCAPE = "landscape";
    static final String PORTRAIT = "portrait";

    /** SharedPreferences file and key. */
    static final String PREFS = "app";
    static final String KEY = "orientation";

    private Orientation() {
    }

    /** "landscape" or "portrait" for what the page or the preferences said; anything else: null. */
    static String clean(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        if (t.equalsIgnoreCase(PORTRAIT)) {
            return PORTRAIT;
        }
        if (t.equalsIgnoreCase(LANDSCAPE)) {
            return LANDSCAPE;
        }
        return null;
    }

    /** What is kept, or landscape when nothing (or nonsense) is. */
    static String saved(String kept) {
        String c = clean(kept);
        return c == null ? LANDSCAPE : c;
    }

    /** The Activity's requested orientation for it: either landscape, or either portrait, by the sensor. */
    static int requested(String orientation) {
        return PORTRAIT.equals(clean(orientation))
                ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
    }
}
