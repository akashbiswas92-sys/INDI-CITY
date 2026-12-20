package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

public class UpdateRulesTest {

    private static final String A = "a".repeat(64);
    private static final String B = "b".repeat(64);
    private static final String C = "c".repeat(64);
    private static final long H = 60L * 60 * 1000;

    private static UpdateInfo info(int code, int minSdk) {
        return new UpdateInfo(code, "1.0." + code, 1000, A, B, minSdk, "");
    }

    private static List<String> l(String... s) {
        return Arrays.asList(s);
    }

    // ---- versions ----

    @Test
    public void onlyAHigherVersionIsAnUpdate() {
        assertEquals(UpdateRules.Verdict.NEWER, UpdateRules.verdict(info(13, 29), 12, 34));
        assertEquals(UpdateRules.Verdict.NOT_NEWER, UpdateRules.verdict(info(12, 29), 12, 34));
        assertEquals(UpdateRules.Verdict.NOT_NEWER, UpdateRules.verdict(info(11, 29), 12, 34));
        assertEquals(UpdateRules.Verdict.NOT_NEWER, UpdateRules.verdict(null, 12, 34));
        assertEquals(UpdateRules.Verdict.NEWER, UpdateRules.verdict(info(2_100_000_000, 29), 2_099_999_999L, 34));
    }

    @Test
    public void aNewerAppForANewerAndroidIsSaidSo() {
        assertEquals(UpdateRules.Verdict.NEEDS_NEWER_ANDROID, UpdateRules.verdict(info(13, 35), 12, 34));
        assertEquals(UpdateRules.Verdict.NEWER, UpdateRules.verdict(info(13, 34), 12, 34));
        assertEquals(UpdateRules.Verdict.NOT_NEWER, UpdateRules.verdict(info(12, 35), 12, 34));
    }

    // ---- when to ask ----

    @Test
    public void asksAtMostEverySixHours() {
        long now = 1_800_000_000_000L;
        assertTrue(UpdateRules.autoCheckDue(now, 0, 0));                    // never asked
        assertFalse(UpdateRules.autoCheckDue(now, now - H, 0));
        assertFalse(UpdateRules.autoCheckDue(now, now - 6 * H + 1, 0));
        assertTrue(UpdateRules.autoCheckDue(now, now - 6 * H, 0));
        assertTrue(UpdateRules.autoCheckDue(now, now - 100 * H, 0));
    }

    @Test
    public void aClockSetBackDoesNotStopTheChecks() {
        long now = 1_800_000_000_000L;
        assertTrue(UpdateRules.autoCheckDue(now, now + 1000 * H, 0));
        assertTrue(UpdateRules.autoCheckDue(now, Long.MAX_VALUE, 0));
        assertTrue(UpdateRules.autoCheckDue(now, -5, 0));
    }

    @Test
    public void aFailedTryWaitsAQuarterOfAnHour() {
        long now = 1_800_000_000_000L;
        assertFalse(UpdateRules.autoCheckDue(now, 0, now - 60_000));
        assertTrue(UpdateRules.autoCheckDue(now, 0, now - UpdateRules.RETRY_AFTER_MS));
        assertTrue(UpdateRules.autoCheckDue(now, 0, now + H));              // try "in the future": clock moved
    }

    // ---- addresses ----

    @Test
    public void onlyHttpsAddressesAreAllowed() {
        assertTrue(UpdateRules.allowedUrl(GameUrls.VERSION_JSON_URL));
        assertTrue(UpdateRules.allowedUrl(GameUrls.APK_URL));
        assertTrue(UpdateRules.allowedUrl("HTTPS://objects.githubusercontent.com/x?sig=1&a=%20"));
        assertFalse(UpdateRules.allowedUrl("http://github.com/x"));
        assertFalse(UpdateRules.allowedUrl("ftp://github.com/x"));
        assertFalse(UpdateRules.allowedUrl("file:///sdcard/x.apk"));
        assertFalse(UpdateRules.allowedUrl("content://x/y"));
        assertFalse(UpdateRules.allowedUrl("https:///nohost"));
        assertFalse(UpdateRules.allowedUrl("https://user:pw@github.com/x"));
        assertFalse(UpdateRules.allowedUrl("https://git hub.com/x"));
        assertFalse(UpdateRules.allowedUrl("//github.com/x"));
        assertFalse(UpdateRules.allowedUrl(""));
        assertFalse(UpdateRules.allowedUrl(null));
        assertFalse(UpdateRules.allowedUrl("https://github.com/" + "x".repeat(9000)));
    }

    @Test
    public void redirectsAreMadeWholeAndMustStayOnHttps() {
        String from = "https://github.com/o/r/releases/latest/download/version.json";
        assertEquals("https://objects.githubusercontent.com/a/b?x=1",
                UpdateRules.redirectTarget(from, "https://objects.githubusercontent.com/a/b?x=1"));
        assertEquals("https://github.com/o/r/releases/download/app-v13/version.json",
                UpdateRules.redirectTarget(from, "/o/r/releases/download/app-v13/version.json"));
        assertEquals("https://github.com/o/r/releases/latest/download/other",
                UpdateRules.redirectTarget(from, "other"));
        assertEquals("https://cdn.example.org/x", UpdateRules.redirectTarget(from, "//cdn.example.org/x"));
        assertNull(UpdateRules.redirectTarget(from, "http://objects.githubusercontent.com/a"));
        assertNull(UpdateRules.redirectTarget("http://github.com/x", "/y"));   // a relative jump keeps http
        assertNull(UpdateRules.redirectTarget(from, "file:///data/local/tmp/x.apk"));
        assertNull(UpdateRules.redirectTarget(from, "javascript:alert(1)"));
        assertNull(UpdateRules.redirectTarget(from, "https://a b/"));
        assertNull(UpdateRules.redirectTarget(from, ""));
        assertNull(UpdateRules.redirectTarget(from, null));
    }

    // ---- signing keys ----

    @Test
    public void theSameSingleKeyIsTheSameSigner() {
        assertTrue(UpdateRules.sameSigner(l(A), l(A), Collections.emptyList(), null));
        assertTrue(UpdateRules.sameSigner(l(A), l(A), Collections.emptyList(), A));
        assertTrue(UpdateRules.sameSigner(l(A), l(A), Collections.emptyList(), A.toUpperCase()));
        assertTrue(UpdateRules.sameSigner(l(A), l(A), null, ""));
    }

    @Test
    public void anotherKeyIsRefused() {
        assertFalse(UpdateRules.sameSigner(l(A), l(B), Collections.emptyList(), null));
        assertFalse(UpdateRules.sameSigner(l(A), l(B), Collections.emptyList(), B));
        assertFalse(UpdateRules.sameSigner(l(A), l(B), l(C, B), B));          // history without our key
    }

    @Test
    public void aRotatedKeyWithOurKeyInItsHistoryIsAccepted() {
        assertTrue(UpdateRules.sameSigner(l(A), l(B), l(A, B), null));
        assertTrue(UpdateRules.sameSigner(l(A), l(C), l(A, B, C), C));
    }

    @Test
    public void theCertificateInVersionJsonMustBeTheApks() {
        assertFalse(UpdateRules.sameSigner(l(A), l(A), Collections.emptyList(), B));
        assertFalse(UpdateRules.sameSigner(l(A), l(B), l(A, B), A));           // must name the APK's current key
    }

    @Test
    public void severalSignersMustBeExactlyTheSameSet() {
        assertTrue(UpdateRules.sameSigner(l(A, B), l(B, A), null, null));
        assertFalse(UpdateRules.sameSigner(l(A, B), l(A), null, null));
        assertFalse(UpdateRules.sameSigner(l(A), l(A, B), null, null));
        assertFalse(UpdateRules.sameSigner(l(A, B), l(A, C), null, null));
        assertFalse(UpdateRules.sameSigner(l(A, B), l(A, B), null, A));        // one certificate named, two signers
    }

    @Test
    public void nothingKnownIsNotTheSameSigner() {
        assertFalse(UpdateRules.sameSigner(null, l(A), null, null));
        assertFalse(UpdateRules.sameSigner(l(A), null, null, null));
        assertFalse(UpdateRules.sameSigner(Collections.emptyList(), l(A), null, null));
        assertFalse(UpdateRules.sameSigner(l(A), Collections.emptyList(), l(A), null));
        assertFalse(UpdateRules.sameSigner(l((String) null), l((String) null), null, null));
    }

    // ---- words ----

    @Test
    public void installerFailuresHavePlainWords() {
        assertEquals(UpdateRules.WORDS_CANCELLED, UpdateRules.words(3));
        assertEquals(UpdateRules.WORDS_KEY, UpdateRules.words(5));
        assertEquals(UpdateRules.WORDS_SPACE, UpdateRules.words(6));
        assertEquals("Not enough space", UpdateRules.words(6));
        assertEquals("Cancelled", UpdateRules.words(3));
        assertEquals("The update is signed with a different key: uninstall the app and install the new one",
                UpdateRules.words(5));
        assertEquals(UpdateRules.WORDS_FAILED, UpdateRules.words(1));
        assertEquals(UpdateRules.WORDS_FAILED, UpdateRules.words(12345));
        for (int s = -2; s < 20; s++) {
            String w = UpdateRules.words(s);
            assertFalse(w.isEmpty());
            assertFalse("no code in the words: " + w, w.matches(".*(STATUS|_|[0-9]).*"));
        }
    }

    @Test
    public void hexIsLowerCase() {
        assertEquals("00ff7f80", UpdateRules.hex(new byte[] {0, -1, 127, -128}));
        assertEquals("", UpdateRules.hex(new byte[0]));
    }
}
