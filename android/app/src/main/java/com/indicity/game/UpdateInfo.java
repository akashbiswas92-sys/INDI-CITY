package com.indicity.game;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * What version.json says about the newest app, checked field by field.
 *
 *   {"versionCode": 12, "versionName": "1.0.12", "size": 123456, "sha256": "&lt;hex of the apk&gt;",
 *    "certSha256": "&lt;hex of the signing certificate&gt;", "minSdk": 29, "notes": "one plain line"}
 *
 * The file comes from the internet, so nothing in it is trusted: {@link #parse} refuses anything
 * that is not exactly this shape (missing fields, wrong types, fractions, numbers out of range,
 * hex that is not 64 signs) and cleans the text fields so they can only ever be shown as text.
 *
 * Plain Java and org.json only: the unit tests run it on any computer.
 */
final class UpdateInfo {

    /** The biggest APK the app will ever download (the design's size cap). */
    static final long MAX_APK_BYTES = 200L * 1024 * 1024;

    /** version.json itself is a few hundred bytes; anything much bigger is not ours. */
    static final int MAX_JSON_BYTES = 64 * 1024;

    /** Android's own limit for versionCode (Play's, and what CI accepts). */
    static final int MAX_VERSION_CODE = 2_100_000_000;

    static final int MAX_NAME_CHARS = 40;
    static final int MAX_NOTES_CHARS = 200;

    private static final Pattern HEX64 = Pattern.compile("[0-9a-f]{64}");
    private static final Pattern VERSION_NAME = Pattern.compile("[0-9A-Za-z][0-9A-Za-z._+-]{0,39}");

    final int versionCode;
    final String versionName;
    final long size;
    /** Lower-case hex of the APK's SHA-256. */
    final String sha256;
    /** Lower-case hex of the SHA-256 of the APK's signing certificate. */
    final String certSha256;
    final int minSdk;
    /** One line of plain text, maybe empty. */
    final String notes;

    UpdateInfo(int versionCode, String versionName, long size, String sha256, String certSha256,
            int minSdk, String notes) {
        this.versionCode = versionCode;
        this.versionName = versionName;
        this.size = size;
        this.sha256 = sha256;
        this.certSha256 = certSha256;
        this.minSdk = minSdk;
        this.notes = notes;
    }

    /** Why a version.json was refused (for the log; the player sees plain words instead). */
    static final class BadFile extends Exception {
        BadFile(String what) {
            super(what);
        }
    }

    /**
     * Reads and checks version.json.
     *
     * @throws BadFile when anything in it is missing, of the wrong kind or out of range
     */
    static UpdateInfo parse(String text) throws BadFile {
        if (text == null) {
            throw new BadFile("no text");
        }
        if (text.length() > MAX_JSON_BYTES) {
            throw new BadFile("too long");
        }
        Object top;
        try {
            JSONTokener t = new JSONTokener(text);
            top = t.nextValue();
            if (t.nextClean() != 0) {
                throw new BadFile("text after the object");
            }
        } catch (JSONException e) {
            throw new BadFile("not JSON");
        }
        if (!(top instanceof JSONObject)) {
            throw new BadFile("not an object");
        }
        JSONObject o = (JSONObject) top;

        int versionCode = (int) whole(o, "versionCode", 1, MAX_VERSION_CODE);
        String versionName = string(o, "versionName");
        if (!VERSION_NAME.matcher(versionName).matches()) {
            throw new BadFile("versionName");
        }
        long size = whole(o, "size", 1, MAX_APK_BYTES);
        String sha256 = hex(o, "sha256");
        String certSha256 = hex(o, "certSha256");
        int minSdk = (int) whole(o, "minSdk", 1, 1000);
        String notes = "";
        if (o.has("notes") && !o.isNull("notes")) {
            notes = oneLine(string(o, "notes"));
        }
        return new UpdateInfo(versionCode, versionName, size, sha256, certSha256, minSdk, notes);
    }

    /** A JSON number that is a whole number from {@code min} to {@code max}. Text such as "12" is refused. */
    private static long whole(JSONObject o, String key, long min, long max) throws BadFile {
        Object v = o.opt(key);
        if (!(v instanceof Number)) {
            throw new BadFile(key + " is not a number");
        }
        BigDecimal d;
        try {
            d = new BigDecimal(v.toString());
        } catch (NumberFormatException e) {
            throw new BadFile(key + " is not a number");    // NaN or Infinity
        }
        if (d.signum() != 0 && d.stripTrailingZeros().scale() > 0) {
            throw new BadFile(key + " is not whole");
        }
        if (d.compareTo(BigDecimal.valueOf(min)) < 0 || d.compareTo(BigDecimal.valueOf(max)) > 0) {
            throw new BadFile(key + " out of range");
        }
        return d.longValueExact();
    }

    private static String string(JSONObject o, String key) throws BadFile {
        Object v = o.opt(key);
        if (!(v instanceof String)) {
            throw new BadFile(key + " is not text");
        }
        return (String) v;
    }

    /** 64 hex signs; upper case is accepted and lowered, colons and spaces are not. */
    private static String hex(JSONObject o, String key) throws BadFile {
        String s = string(o, key).toLowerCase(Locale.ROOT);
        if (!HEX64.matcher(s).matches()) {
            throw new BadFile(key + " is not 64 hex signs");
        }
        return s;
    }

    /** One line: control and format signs become spaces, runs of spaces one, at most 200 signs. */
    static String oneLine(String s) {
        StringBuilder b = new StringBuilder(Math.min(s.length(), MAX_NOTES_CHARS + 1));
        boolean space = true;                       // drops spaces at the start
        int kept = 0;
        for (int i = 0; i < s.length() && kept <= MAX_NOTES_CHARS; ) {
            int c = s.codePointAt(i);
            i += Character.charCount(c);
            int type = Character.getType(c);
            boolean blank = Character.isWhitespace(c) || Character.isSpaceChar(c)
                    || (type == Character.CONTROL)
                    || (type == Character.FORMAT && c != 0x200d)   // keep the joiner inside emoji
                    || type == Character.SURROGATE || type == Character.UNASSIGNED
                    || type == Character.PRIVATE_USE;
            if (blank) {
                if (!space) {
                    b.append(' ');
                    space = true;
                    kept++;
                }
            } else {
                b.appendCodePoint(c);
                space = false;
                kept++;
            }
        }
        String out = b.toString().trim();
        if (out.codePointCount(0, out.length()) > MAX_NOTES_CHARS) {
            out = out.substring(0, out.offsetByCodePoints(0, MAX_NOTES_CHARS - 1)).trim() + "\u2026";
        }
        return out;
    }

    /** As JSON again (kept on the phone so a restart within 6 hours still knows the answer). */
    String toJson() {
        try {
            return new JSONObject()
                    .put("versionCode", versionCode)
                    .put("versionName", versionName)
                    .put("size", size)
                    .put("sha256", sha256)
                    .put("certSha256", certSha256)
                    .put("minSdk", minSdk)
                    .put("notes", notes)
                    .toString();
        } catch (JSONException e) {
            return "";                              // cannot happen: fixed keys, plain values
        }
    }
}
