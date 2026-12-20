package com.indicity.game;

/**
 * Is the phone's Android System WebView new enough for the game? Plain Java, unit tested.
 * The game needs things (private file storage for models, module workers, WebGL2) that old ones lack.
 */
final class WebViewVersion {

    /** The oldest WebView the game is allowed to start on. */
    static final int MIN_MAJOR = 120;

    private WebViewVersion() {
    }

    /** The first number of a version name such as "143.0.7499.34"; -1 when it cannot be read. */
    static int major(String versionName) {
        if (versionName == null) {
            return -1;
        }
        String s = versionName.trim();
        int n = 0;
        int digits = 0;
        while (digits < s.length() && digits < 6 && s.charAt(digits) >= '0' && s.charAt(digits) <= '9') {
            n = n * 10 + (s.charAt(digits) - '0');
            digits++;
        }
        return digits == 0 ? -1 : n;
    }

    /**
     * True when the "please update" screen must be shown: no WebView at all, or one older than
     * {@link #MIN_MAJOR}. A version name that cannot be read is given a try.
     *
     * @param hasPackage  false when Android reports no WebView
     * @param versionName the WebView's version name, may be null
     */
    static boolean tooOld(boolean hasPackage, String versionName) {
        if (!hasPackage) {
            return true;
        }
        int m = major(versionName);
        return m >= 0 && m < MIN_MAJOR;
    }
}
