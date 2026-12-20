package com.indicity.game;

import java.util.Locale;

/**
 * Every address the app knows, and the rule that says where a link may go.
 * Plain Java on purpose (no Android classes): the unit tests run it on any computer.
 *
 * The addresses are constants here. Nothing in the page can change them.
 */
final class GameUrls {

    /** The game. Always loaded exactly like this (https, with the last slash, no question mark part). */
    static final String GAME_URL = "https://akashbiswas92-sys.github.io/INDI-CITY/";

    /** What the newest app is (written by CI next to the APK). For the updater. */
    static final String VERSION_JSON_URL =
            "https://github.com/akashbiswas92-sys/INDI-CITY/releases/latest/download/version.json";

    /** The newest app itself. For the updater. */
    static final String APK_URL =
            "https://github.com/akashbiswas92-sys/INDI-CITY/releases/latest/download/indi-city.apk";

    private static final String GAME_HOST = "akashbiswas92-sys.github.io";
    private static final String GAME_PATH = "/indi-city/";

    /** Where a link goes. */
    enum Where {
        /** Under the game's address: stays in the app's view. */
        GAME,
        /** Another web page or a mail link: opened outside the app (browser, mail app). */
        OUTSIDE,
        /** Anything else (intent:, file:, content:, javascript:, data:, broken addresses): dropped. */
        REFUSED
    }

    private GameUrls() {
    }

    /** True only for https addresses of the game's own site and folder. */
    static boolean isGame(String url) {
        return where(url) == Where.GAME;
    }

    /**
     * True for a download the browser can fetch: an http or https address (the game's own site
     * included). blob: and data: downloads are not: the game saves those through the bridge.
     */
    static boolean isWebDownload(String url) {
        Where w = where(url);
        return w == Where.GAME || (w == Where.OUTSIDE && !url.regionMatches(true, 0, "mailto:", 0, 7));
    }

    /**
     * Decides where a link goes. The scheme and the host are compared without regard to upper and
     * lower case, and so is the folder /INDI-CITY/.
     */
    static Where where(String url) {
        if (url == null || url.isEmpty() || url.length() > 8192) {
            return Where.REFUSED;
        }
        for (int i = 0; i < url.length(); i++) {
            char c = url.charAt(i);
            if (c <= ' ' || c == 0x7f) {
                return Where.REFUSED;            // a real address never holds spaces or control signs
            }
        }
        int colon = url.indexOf(':');
        if (colon <= 0) {
            return Where.REFUSED;
        }
        String scheme = url.substring(0, colon).toLowerCase(Locale.ROOT);
        String rest = url.substring(colon + 1);
        if (scheme.equals("mailto")) {
            return rest.isEmpty() ? Where.REFUSED : Where.OUTSIDE;
        }
        boolean https = scheme.equals("https");
        if (!https && !scheme.equals("http")) {
            return Where.REFUSED;
        }
        if (!rest.startsWith("//")) {
            return Where.REFUSED;
        }
        int end = rest.length();
        for (int i = 2; i < rest.length(); i++) {
            char c = rest.charAt(i);
            if (c == '/' || c == '?' || c == '#' || c == '\\') {
                end = i;
                break;
            }
        }
        String authority = rest.substring(2, end).toLowerCase(Locale.ROOT);
        if (authority.isEmpty() || authority.indexOf('@') >= 0) {
            return Where.REFUSED;                // no host, or a "name@" in front of the host: a trick
        }
        if (!https) {
            return Where.OUTSIDE;
        }
        if (!authority.equals(GAME_HOST) && !authority.equals(GAME_HOST + ":443")) {
            return Where.OUTSIDE;
        }
        int pathEnd = rest.length();
        for (int i = end; i < rest.length(); i++) {
            char c = rest.charAt(i);
            if (c == '?' || c == '#') {
                pathEnd = i;
                break;
            }
        }
        String path = rest.substring(end, pathEnd).toLowerCase(Locale.ROOT);
        if (!path.startsWith(GAME_PATH) || climbs(path)) {
            return Where.OUTSIDE;                // another site of the same host
        }
        return Where.GAME;
    }

    /** True when a path could leave its folder: "..", ".", a backslash, or their %-written forms. */
    private static boolean climbs(String lowerPath) {
        if (lowerPath.indexOf('\\') >= 0 || lowerPath.contains("%5c") || lowerPath.contains("%2f")) {
            return true;
        }
        String plain = lowerPath.replace("%2e", ".");
        for (String part : plain.split("/", -1)) {
            if (part.equals(".") || part.equals("..")) {
                return true;
            }
        }
        return false;
    }
}
