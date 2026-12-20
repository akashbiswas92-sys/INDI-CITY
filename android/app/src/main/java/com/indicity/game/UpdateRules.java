package com.indicity.game;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * The updater's decisions that need no phone: when to ask GitHub, whether an update is one, which
 * addresses a download may pass through, whether two apps are signed by the same key, and the
 * plain words the player reads when something goes wrong.
 *
 * Plain Java only: the unit tests run it on any computer. The numbers in {@link #words(int)} are
 * PackageInstaller's STATUS_ constants, which the compiler copies in.
 */
final class UpdateRules {

    /** The app asks GitHub by itself at most this often. */
    static final long AUTO_CHECK_EVERY_MS = 6L * 60 * 60 * 1000;

    /** After an automatic check that failed (no internet), wait this long before the next try. */
    static final long RETRY_AFTER_MS = 15L * 60 * 1000;

    /** A download may be sent on through at most this many addresses. */
    static final int MAX_REDIRECTS = 8;

    /** Progress news for the page at most this often (about four times a second). */
    static final long PROGRESS_EVERY_MS = 250;

    // ---- what the player reads (the game adds ". Tap to try again.") ----
    static final String WORDS_FAILED = "The update did not work";
    static final String WORDS_OFFLINE = "Could not reach GitHub. Check your internet";
    static final String WORDS_BAD_INFO = "The update information on GitHub is broken";
    static final String WORDS_NOT_NEWER = "There is no newer version";
    static final String WORDS_NEEDS_NEWER_ANDROID = "The new version needs a newer Android than this phone has";
    static final String WORDS_STOPPED = "The download stopped. Check your internet";
    static final String WORDS_DAMAGED = "The download was damaged";
    static final String WORDS_TOO_BIG = "The update file is too big";
    static final String WORDS_SPACE = "Not enough space";
    static final String WORDS_OTHER_APP = "The downloaded file is not this game";
    static final String WORDS_KEY = "The update is signed with a different key: uninstall the app and install the new one";
    static final String WORDS_CANCELLED = "Cancelled";
    static final String WORDS_NOT_ALLOWED = "INDI CITY may not install apps yet. Allow it under Install unknown apps";
    static final String WORDS_BLOCKED = "This phone does not allow the update";
    static final String WORDS_INCOMPATIBLE = "The update does not work on this phone";
    static final String WORDS_SLOW = "Android took too long to install it";
    static final String WORDS_TEST_BUILD = "This test build cannot update itself. Install the app from GitHub";

    /** What a version.json says compared with the app on the phone. */
    enum Verdict {
        /** A newer app this phone can run. */
        NEWER,
        /** Not newer (the same or older). */
        NOT_NEWER,
        /** Newer, but it needs a newer Android. */
        NEEDS_NEWER_ANDROID
    }

    private UpdateRules() {
    }

    static Verdict verdict(UpdateInfo info, long installedVersionCode, int androidApi) {
        if (info == null || info.versionCode <= installedVersionCode) {
            return Verdict.NOT_NEWER;
        }
        return info.minSdk > androidApi ? Verdict.NEEDS_NEWER_ANDROID : Verdict.NEWER;
    }

    /**
     * Time for an automatic check? {@code lastSuccess} is when GitHub last answered (wall clock,
     * 0 = never), {@code lastTry} when the app last tried (0 = not yet). A clock that was set
     * back (a time in the future) counts as "long ago", so a wrong clock cannot stop the checks.
     */
    static boolean autoCheckDue(long now, long lastSuccess, long lastTry) {
        if (lastTry > 0 && lastTry <= now && now - lastTry < RETRY_AFTER_MS) {
            return false;
        }
        return lastSuccess <= 0 || lastSuccess > now || now - lastSuccess >= AUTO_CHECK_EVERY_MS;
    }

    /**
     * True for an address a request may go to: https with a host, no "name@" in front of it.
     * Every address of a chain of redirects is checked, so a download never leaves https.
     */
    static boolean allowedUrl(String url) {
        if (url == null || url.isEmpty() || url.length() > 8192) {
            return false;
        }
        try {
            URI u = new URI(url);
            return "https".equals(lower(u.getScheme()))
                    && u.getHost() != null && !u.getHost().isEmpty()
                    && u.getRawUserInfo() == null;
        } catch (URISyntaxException e) {
            return false;
        }
    }

    /**
     * The address a redirect points to, made whole from the address it came from, or null when
     * it may not be followed.
     */
    static String redirectTarget(String from, String location) {
        if (location == null || location.isEmpty() || location.length() > 8192) {
            return null;
        }
        try {
            String to = new URI(from).resolve(new URI(location.trim())).toString();
            return allowedUrl(to) ? to : null;
        } catch (URISyntaxException | IllegalArgumentException e) {
            return null;
        }
    }

    /**
     * Would Android accept the new APK as an update of the installed app, as far as the signing
     * key goes? Every list holds lower-case hex SHA-256 digests of certificates.
     *
     * - Signed by several keys (no key rotation is possible then): exactly the same set.
     * - Signed by one key: the same key, or a new key whose rotation history (proof of the
     *   change, oldest first) holds the installed app's key.
     * - If version.json names the certificate, the APK's current one must be that one too.
     */
    static boolean sameSigner(List<String> installedSigners, List<String> apkSigners,
            List<String> apkHistory, String expectedCert) {
        if (installedSigners == null || apkSigners == null
                || installedSigners.isEmpty() || apkSigners.isEmpty()) {
            return false;
        }
        Set<String> installed = new HashSet<>(installedSigners);
        Set<String> apk = new HashSet<>(apkSigners);
        if (installed.contains(null) || apk.contains(null)) {
            return false;
        }
        boolean ok;
        if (installed.size() > 1 || apk.size() > 1) {
            ok = installed.equals(apk);
        } else {
            String now = installedSigners.get(0);
            String next = apkSigners.get(0);
            ok = now.equals(next) || (apkHistory != null && apkHistory.contains(now));
        }
        if (ok && expectedCert != null && !expectedCert.isEmpty()) {
            ok = apk.size() == 1 && apk.contains(expectedCert.toLowerCase(Locale.ROOT));
        }
        return ok;
    }

    /** The player's words for a PackageInstaller status that is a failure. */
    static String words(int status) {
        switch (status) {
            case 3:                     // STATUS_FAILURE_ABORTED: the player said no, or left
                return WORDS_CANCELLED;
            case 5:                     // STATUS_FAILURE_CONFLICT: another key (or a clash)
                return WORDS_KEY;
            case 6:                     // STATUS_FAILURE_STORAGE
                return WORDS_SPACE;
            case 4:                     // STATUS_FAILURE_INVALID: broken APK, or not newer
                return WORDS_DAMAGED;
            case 2:                     // STATUS_FAILURE_BLOCKED: a rule of the phone or its owner
                return WORDS_BLOCKED;
            case 7:                     // STATUS_FAILURE_INCOMPATIBLE
                return WORDS_INCOMPATIBLE;
            case 8:                     // STATUS_FAILURE_TIMEOUT (Android 14)
                return WORDS_SLOW;
            default:
                return WORDS_FAILED;
        }
    }

    /** Lower-case hex. */
    static String hex(byte[] bytes) {
        char[] digits = "0123456789abcdef".toCharArray();
        StringBuilder b = new StringBuilder(bytes.length * 2);
        for (byte x : bytes) {
            b.append(digits[(x >> 4) & 15]).append(digits[x & 15]);
        }
        return b.toString();
    }

    private static String lower(String s) {
        return s == null ? null : s.toLowerCase(Locale.ROOT);
    }
}
