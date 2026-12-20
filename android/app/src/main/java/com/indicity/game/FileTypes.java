package com.indicity.game;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Small rules about files: what the file picker should show, and what name and kind a file saved
 * from the game may have. Plain Java, unit tested.
 */
final class FileTypes {

    /** The biggest text the game may save in one go (characters). The game's files are far smaller. */
    static final int MAX_SAVE_CHARS = 20_000_000;

    private static final String ANY = "*/*";

    private FileTypes() {
    }

    // ---------------------------------------------------------------- the file picker

    /**
     * The kinds of file the picker should offer for a page's "accept" list.
     *
     * Only a list made purely of real kinds such as "video/*" or "image/*" narrows the picker.
     * Lists with file endings (".glb,.gltf", ".gguf,application/octet-stream") or no list at all
     * give "any file": Android does not know those endings, and would grey the right files out.
     * The game checks the file's name itself.
     *
     * @return never empty; one entry "*&#47;*" means any file
     */
    static String[] pickerTypes(String[] accept) {
        List<String> real = new ArrayList<>();
        if (accept != null) {
            for (String entry : accept) {
                if (entry == null) {
                    continue;
                }
                for (String one : entry.split(",")) {
                    String t = one.trim().toLowerCase(Locale.ROOT);
                    if (t.isEmpty()) {
                        continue;
                    }
                    if (!isMimeType(t) || t.equals("application/octet-stream")) {
                        return new String[] {ANY};
                    }
                    if (!real.contains(t)) {
                        real.add(t);
                    }
                }
            }
        }
        if (real.isEmpty() || real.contains(ANY)) {
            return new String[] {ANY};
        }
        return real.toArray(new String[0]);
    }

    /**
     * The page's "accept" list, cleaned: lower case, one entry per kind or ending ("image/*",
     * ".glb"). Endings without their dot get one ("glb" → ".glb"). Empty: anything.
     */
    static List<String> acceptList(String[] accept) {
        List<String> out = new ArrayList<>();
        if (accept == null) {
            return out;
        }
        for (String entry : accept) {
            if (entry == null) {
                continue;
            }
            for (String one : entry.split(",")) {
                String t = one.trim().toLowerCase(Locale.ROOT);
                if (t.isEmpty()) {
                    continue;
                }
                if (t.indexOf('/') < 0 && !t.startsWith(".")) {
                    t = "." + t;
                }
                if (!out.contains(t)) {
                    out.add(t);
                }
            }
        }
        return out;
    }

    /**
     * Does a file with this name and kind fit the page's "accept" list (the app's own file picker
     * shows only these)? An empty list or "*&#47;*" takes everything; ".glb" matches the name's
     * ending; "image/*" the kind's first part; "application/json" the kind exactly.
     * "application/octet-stream" (any binary file) takes everything only when the list has no
     * endings: next to ".gguf" it only stands for "a file Android doesn't know", and the ending
     * decides. Hidden files (".x") never show.
     */
    static boolean accepts(List<String> accept, String name, String mime) {
        String n = name == null ? "" : name.toLowerCase(Locale.ROOT);
        if (n.isEmpty() || n.startsWith(".")) {
            return false;
        }
        if (accept == null || accept.isEmpty()) {
            return true;
        }
        String m = mime == null ? "" : mime.toLowerCase(Locale.ROOT);
        boolean endings = false;
        for (String a : accept) {
            endings |= a.startsWith(".");
        }
        for (String a : accept) {
            if (a.equals(ANY) || (a.equals("application/octet-stream") && !endings)) {
                return true;
            }
            if (a.startsWith(".")) {
                if (n.endsWith(a) && n.length() > a.length()) {
                    return true;
                }
            } else if (a.endsWith("/*")) {
                if (m.startsWith(a.substring(0, a.length() - 1))) {
                    return true;
                }
            } else if (a.equals(m) && !(endings && a.equals("application/octet-stream"))) {
                return true;
            }
        }
        return false;
    }

    /** "file picked: .glb, 12.3 MB" for the app's trail: the name's ending only, never the name. */
    static String pickedNote(String name, long size) {
        String ending = "";
        int dot = name == null ? -1 : name.lastIndexOf('.');
        if (dot >= 0 && name.length() - dot <= 10) {
            ending = name.substring(dot).toLowerCase(Locale.ROOT);
        }
        return "file picked: " + (ending.isEmpty() ? "a file" : ending)
                + (size >= 0 ? ", " + sizeText(size) : "");
    }

    /** "2.3 MB", "870 KB", "12 B" (-1: ""). */
    static String sizeText(long bytes) {
        if (bytes < 0) {
            return "";
        }
        if (bytes >= 1024L * 1024 * 1024) {
            return String.format(Locale.ROOT, "%.1f GB", bytes / (1024.0 * 1024 * 1024));
        }
        if (bytes >= 1024L * 1024) {
            return String.format(Locale.ROOT, "%.1f MB", bytes / (1024.0 * 1024));
        }
        if (bytes >= 1024) {
            return (bytes / 1024) + " KB";
        }
        return bytes + " B";
    }

    /** "type/subtype" in plain letters, for example "video/*" or "application/json". */
    static boolean isMimeType(String s) {
        if (s == null) {
            return false;
        }
        int slash = s.indexOf('/');
        if (slash <= 0 || slash != s.lastIndexOf('/') || slash == s.length() - 1 || s.length() > 100) {
            return false;
        }
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
                    || c == '/' || c == '.' || c == '+' || c == '-' || c == '*';
            if (!ok) {
                return false;
            }
        }
        return true;
    }

    // ---------------------------------------------------------------- saving a text file

    /**
     * A safe file name for Downloads, made from what the page asked for: no folders, no hidden
     * files, no odd signs, at most 80 characters, and always one of the plain text endings
     * (.txt, .json, .csv). Anything else gets ".txt" added, so the page can never write a file that
     * Android would treat as an app or a script.
     */
    static String safeName(String name) {
        String s = name == null ? "" : name;
        int cut = Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\'));
        if (cut >= 0) {
            s = s.substring(cut + 1);
        }
        if (s.length() > 1000) {
            s = s.substring(s.length() - 1000);     // an absurd name: keep its end, where the ending is
        }
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
                    || c == '.' || c == '-' || c == '_' || c == ' ' || c == '(' || c == ')';
            b.append(ok ? c : '_');
        }
        s = b.toString().trim();
        while (s.startsWith(".")) {
            s = s.substring(1).trim();
        }
        String ending = ".txt";
        String lower = s.toLowerCase(Locale.ROOT);
        for (String e : new String[] {".txt", ".json", ".csv"}) {
            if (lower.endsWith(e)) {
                ending = s.substring(s.length() - e.length()).toLowerCase(Locale.ROOT);
                s = s.substring(0, s.length() - e.length());
                break;
            }
        }
        s = s.trim();
        while (s.endsWith(".")) {
            s = s.substring(0, s.length() - 1).trim();
        }
        if (s.isEmpty()) {
            s = "indi-city";
        }
        if (s.length() > 80 - ending.length()) {
            s = s.substring(0, 80 - ending.length()).trim();
        }
        return s + ending;
    }

    /** The kind Android files a saved name under. Follows the ending, never the page's word. */
    static String mimeForName(String safeName) {
        String lower = safeName == null ? "" : safeName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".json")) {
            return "application/json";
        }
        if (lower.endsWith(".csv")) {
            return "text/csv";
        }
        return "text/plain";
    }
}
