package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.json.JSONObject;
import org.junit.Test;

public class UpdateInfoTest {

    static final String SHA = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    static final String CERT = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

    /** The design's example, as CI writes it. */
    static String good() {
        return "{\"versionCode\": 12, \"versionName\": \"1.0.12\", \"size\": 123456, \"sha256\": \"" + SHA
                + "\", \"certSha256\": \"" + CERT + "\", \"minSdk\": 29, \"notes\": \"one plain line\"}\n";
    }

    /** The good file with one field replaced by raw JSON text ({@code null} = left out). */
    static String with(String key, String rawValue) throws Exception {
        JSONObject o = new JSONObject(good());
        o.remove(key);
        String text = o.toString();
        if (rawValue == null) {
            return text;
        }
        return text.substring(0, text.length() - 1) + ",\"" + key + "\":" + rawValue + "}";
    }

    private static void refused(String text) {
        try {
            UpdateInfo.parse(text);
            fail("accepted: " + text);
        } catch (UpdateInfo.BadFile expected) {
            // fine
        }
    }

    @Test
    public void readsTheDesignsExample() throws Exception {
        UpdateInfo i = UpdateInfo.parse(good());
        assertEquals(12, i.versionCode);
        assertEquals("1.0.12", i.versionName);
        assertEquals(123456L, i.size);
        assertEquals(SHA, i.sha256);
        assertEquals(CERT, i.certSha256);
        assertEquals(29, i.minSdk);
        assertEquals("one plain line", i.notes);
    }

    @Test
    public void roundTripsThroughToJson() throws Exception {
        UpdateInfo i = UpdateInfo.parse(good());
        UpdateInfo j = UpdateInfo.parse(i.toJson());
        assertEquals(i.toJson(), j.toJson());
    }

    @Test
    public void upperCaseHexIsLowered() throws Exception {
        UpdateInfo i = UpdateInfo.parse(with("sha256", "\"" + SHA.toUpperCase() + "\""));
        assertEquals(SHA, i.sha256);
    }

    @Test
    public void notesMayBeMissingOrNull() throws Exception {
        assertEquals("", UpdateInfo.parse(with("notes", null)).notes);
        assertEquals("", UpdateInfo.parse(with("notes", "null")).notes);
    }

    @Test
    public void wholeNumbersWrittenAsFractionsWithZeroAreFine() throws Exception {
        assertEquals(12, UpdateInfo.parse(with("versionCode", "12.0")).versionCode);
        assertEquals(1000L, UpdateInfo.parse(with("size", "1e3")).size);
    }

    @Test
    public void refusesWhatIsNotAnObject() {
        refused(null);
        refused("");
        refused("   ");
        refused("[]");
        refused("12");
        refused("\"text\"");
        refused("null");
        refused("<html>Not Found</html>");
        refused("{");
        refused(good() + "{}");                         // text after the object
    }

    @Test
    public void refusesMissingFields() throws Exception {
        for (String key : new String[] {"versionCode", "versionName", "size", "sha256", "certSha256", "minSdk"}) {
            refused(with(key, null));
            refused(with(key, "null"));
        }
    }

    @Test
    public void refusesWrongTypes() throws Exception {
        refused(with("versionCode", "\"13\""));
        refused(with("versionCode", "true"));
        refused(with("versionCode", "[13]"));
        refused(with("versionCode", "{\"n\":13}"));
        refused(with("size", "\"123456\""));
        refused(with("minSdk", "\"29\""));
        refused(with("versionName", "1.0"));
        refused(with("versionName", "12"));
        refused(with("sha256", "12"));
        refused(with("certSha256", "[\"" + CERT + "\"]"));
        refused(with("notes", "42"));
        refused(with("notes", "{\"a\":1}"));
    }

    @Test
    public void refusesNumbersOutOfRange() throws Exception {
        refused(with("versionCode", "0"));
        refused(with("versionCode", "-12"));
        refused(with("versionCode", "2100000001"));
        refused(with("versionCode", "9223372036854775808"));
        refused(with("versionCode", "1e400"));
        refused(with("versionCode", "12.5"));
        refused(with("size", "0"));
        refused(with("size", "-1"));
        refused(with("size", String.valueOf(UpdateInfo.MAX_APK_BYTES + 1)));
        refused(with("size", "99999999999999999999999999999"));
        refused(with("size", "1.5"));
        refused(with("minSdk", "0"));
        refused(with("minSdk", "-29"));
        refused(with("minSdk", "1001"));
        refused(with("minSdk", "29.1"));
    }

    @Test
    public void acceptsTheEdgesOfTheRanges() throws Exception {
        assertEquals(UpdateInfo.MAX_VERSION_CODE, UpdateInfo.parse(with("versionCode", "2100000000")).versionCode);
        assertEquals(UpdateInfo.MAX_APK_BYTES,
                UpdateInfo.parse(with("size", String.valueOf(UpdateInfo.MAX_APK_BYTES))).size);
        assertEquals(1, UpdateInfo.parse(with("minSdk", "1")).minSdk);
    }

    @Test
    public void refusesHexThatIsNotSha256() throws Exception {
        String[] bad = {
            "\"\"",
            "\"" + SHA.substring(1) + "\"",                     // 63 signs
            "\"" + SHA + "0\"",                                 // 65 signs
            "\"" + SHA.substring(1) + "g\"",                    // not hex
            "\"" + SHA.substring(2) + "0x\"",
            "\" " + SHA.substring(1) + "\"",                    // a space
            "\"" + SHA.substring(0, 62) + ":0\"",               // a colon
            "\"" + SHA.substring(1) + "\\u0660\"",              // an Arabic-Indic zero
        };
        for (String b : bad) {
            refused(with("sha256", b));
            refused(with("certSha256", b));
        }
    }

    @Test
    public void refusesOddVersionNames() throws Exception {
        refused(with("versionName", "\"\""));
        refused(with("versionName", "\" 1.0\""));
        refused(with("versionName", "\"1.0 beta\""));
        refused(with("versionName", "\"<b>1</b>\""));
        refused(with("versionName", "\"1.0\\n2\""));
        refused(with("versionName", "\"" + "1".repeat(41) + "\""));
        assertEquals("1.0.12-rc.1+b5", UpdateInfo.parse(with("versionName", "\"1.0.12-rc.1+b5\"")).versionName);
    }

    @Test
    public void refusesAHugeFile() {
        StringBuilder b = new StringBuilder(good());
        b.setLength(b.length() - 2);                    // drop "}\n"
        b.append(", \"pad\": \"");
        while (b.length() < UpdateInfo.MAX_JSON_BYTES) {
            b.append("xxxxxxxxxxxxxxxx");
        }
        b.append("\"}");
        refused(b.toString());
    }

    @Test
    public void unknownFieldsAreIgnored() throws Exception {
        assertEquals(12, UpdateInfo.parse(with("future", "{\"a\":[1,2,3]}")).versionCode);
    }

    @Test
    public void notesBecomeOnePlainLine() throws Exception {
        assertEquals("a b c", UpdateInfo.parse(with("notes", "\"  a\\n\\tb\\u2028\\u0000c  \"")).notes);
        assertEquals("x y", UpdateInfo.oneLine("x\u200b\u202ey"));         // invisible and direction signs
        assertEquals("\ud83d\udc68\u200d\ud83d\udc69 ok", UpdateInfo.oneLine("\ud83d\udc68\u200d\ud83d\udc69 ok"));
        assertEquals("a b", UpdateInfo.oneLine("a\ud800b"));                  // a lone half of a pair
        assertEquals("", UpdateInfo.oneLine(" \n "));
    }

    @Test
    public void longNotesAreCut() {
        String n = UpdateInfo.oneLine("word ".repeat(1000));
        assertEquals(UpdateInfo.MAX_NOTES_CHARS, n.codePointCount(0, n.length()));
        assertTrue(n.endsWith("\u2026"));
        String emoji = UpdateInfo.oneLine("\ud83c\udf06".repeat(500));
        assertEquals(UpdateInfo.MAX_NOTES_CHARS, emoji.codePointCount(0, emoji.length()));
        String exact = "a".repeat(UpdateInfo.MAX_NOTES_CHARS);
        assertEquals(exact, UpdateInfo.oneLine(exact));
    }
}
