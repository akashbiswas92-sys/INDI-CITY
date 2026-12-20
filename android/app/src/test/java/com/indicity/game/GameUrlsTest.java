package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class GameUrlsTest {

    private static void game(String url) {
        assertEquals(url, GameUrls.Where.GAME, GameUrls.where(url));
    }

    private static void outside(String url) {
        assertEquals(url, GameUrls.Where.OUTSIDE, GameUrls.where(url));
    }

    private static void refused(String url) {
        assertEquals(url, GameUrls.Where.REFUSED, GameUrls.where(url));
    }

    @Test
    public void constantsAreTheDesignsAddresses() {
        assertEquals("https://akashbiswas92-sys.github.io/INDI-CITY/", GameUrls.GAME_URL);
        assertEquals("https://github.com/akashbiswas92-sys/INDI-CITY/releases/latest/download/version.json",
                GameUrls.VERSION_JSON_URL);
        assertEquals("https://github.com/akashbiswas92-sys/INDI-CITY/releases/latest/download/indi-city.apk",
                GameUrls.APK_URL);
        assertTrue(GameUrls.isGame(GameUrls.GAME_URL));
    }

    @Test
    public void theGameStaysInside() {
        game("https://akashbiswas92-sys.github.io/INDI-CITY/");
        game("https://akashbiswas92-sys.github.io/INDI-CITY/index.html");
        game("https://akashbiswas92-sys.github.io/INDI-CITY/#access_token=abc&type=magiclink");
        game("https://akashbiswas92-sys.github.io/INDI-CITY/?code=123");
        game("https://akashbiswas92-sys.github.io/INDI-CITY/assets/hero.glb");
        game("https://akashbiswas92-sys.github.io:443/INDI-CITY/");
    }

    @Test
    public void caseDoesNotMatterForSchemeHostAndFolder() {
        game("HTTPS://AKASHBISWAS92-SYS.GITHUB.IO/INDI-CITY/");
        game("https://akashbiswas92-sys.github.io/indi-city/");
        game("hTTps://Akashbiswas92-Sys.GitHub.io/Indi-City/sw.js");
    }

    @Test
    public void otherWebPagesOpenOutside() {
        outside("https://example.com/");
        outside("http://example.com/");
        outside("https://github.com/akashbiswas92-sys/INDI-CITY/releases");
        outside("https://akashbiswas92-sys.github.io/");                     // the user's other sites
        outside("https://akashbiswas92-sys.github.io/OTHER/");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY-2/");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY");            // no last slash: not the game's folder
        outside("https://akashbiswas92-sys.github.io.evil.com/INDI-CITY/");
        outside("https://evil.com/akashbiswas92-sys.github.io/INDI-CITY/");
        outside("https://evil.com/?u=https://akashbiswas92-sys.github.io/INDI-CITY/");
        outside("https://akashbiswas92-sys.github.io:8443/INDI-CITY/");
        outside("http://akashbiswas92-sys.github.io/INDI-CITY/");            // only https is the game
        outside("http://127.0.0.1:8080/health");                             // the Termux AI's own page
        outside("mailto:someone@example.com");
        outside("MAILTO:someone@example.com");
    }

    @Test
    public void climbingOutOfTheFolderIsNotTheGame() {
        outside("https://akashbiswas92-sys.github.io/INDI-CITY/../other/");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY/%2e%2e/other/");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY/%2E%2E/other/");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY/./x");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY/a%2fb");
        outside("https://akashbiswas92-sys.github.io/INDI-CITY/a%5cb");
    }

    @Test
    public void tricksWithTheHostAreRefused() {
        refused("https://akashbiswas92-sys.github.io@evil.com/INDI-CITY/");
        refused("https://user:pass@akashbiswas92-sys.github.io/INDI-CITY/");
        // A browser reads "\" as "/": the host here is evil.com, so it is not the game.
        outside("https://evil.com\\@akashbiswas92-sys.github.io/INDI-CITY/");
        refused("https:///INDI-CITY/");
        refused("https:akashbiswas92-sys.github.io/INDI-CITY/");
        assertFalse(GameUrls.isGame("https://akashbiswas92-sys.github.io\\INDI-CITY\\"));
    }

    @Test
    public void everyOtherKindOfAddressIsRefused() {
        refused(null);
        refused("");
        refused("intent://scan/#Intent;scheme=zxing;package=com.google.zxing.client.android;end");
        refused("INTENT://x#Intent;end");
        refused("file:///sdcard/Download/x.html");
        refused("file:///android_asset/bridge-test.html");
        refused("content://com.android.providers.downloads/1");
        refused("javascript:alert(1)");
        refused("JavaScript:alert(1)");
        refused("data:text/html,<script>alert(1)</script>");
        refused("blob:https://akashbiswas92-sys.github.io/1234");
        refused("market://details?id=com.google.android.webview");
        refused("tel:123");
        refused("sms:123");
        refused("about:blank");
        refused("ftp://example.com/");
        refused("mailto:");
        refused("no scheme here");
        refused("://x");
        refused("https://akashbiswas92-sys.github.io/INDI-CITY/ x");          // a space
        refused("https://akashbiswas92-sys.github.io/INDI-CITY/\n");
        refused(" https://akashbiswas92-sys.github.io/INDI-CITY/");
    }

    @Test
    public void downloadsThatTheBrowserCanFetch() {
        assertTrue(GameUrls.isWebDownload("https://akashbiswas92-sys.github.io/INDI-CITY/file.zip"));
        assertTrue(GameUrls.isWebDownload("https://example.com/file.zip"));
        assertTrue(GameUrls.isWebDownload("http://example.com/file.zip"));
        assertFalse(GameUrls.isWebDownload("blob:https://akashbiswas92-sys.github.io/1234"));
        assertFalse(GameUrls.isWebDownload("data:text/plain,hello"));
        assertFalse(GameUrls.isWebDownload("mailto:someone@example.com"));
        assertFalse(GameUrls.isWebDownload("file:///sdcard/x"));
        assertFalse(GameUrls.isWebDownload(null));
    }

    @Test
    public void veryLongAddressesAreRefused() {
        StringBuilder b = new StringBuilder(GameUrls.GAME_URL);
        while (b.length() <= 8192) {
            b.append("aaaaaaaaaa");
        }
        refused(b.toString());
    }
}
