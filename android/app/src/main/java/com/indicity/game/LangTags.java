package com.indicity.game;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Language tags as the page and the phone write them, made alike: "hi_IN", "hi-in", "HIN-IND" all
 * become "hi-IN"; "en" stays "en"; a script is kept ("sr-Latn-RS"); anything else ("x-hia-local",
 * variants, extensions) is left out. Something that is not a language tag at all becomes "".
 *
 * The result is safe to hand to Android (only letters, digits and hyphens).
 *
 * Plain Java: the unit tests run it on any computer.
 */
final class LangTags {

    private LangTags() {
    }

    private static Map<String, String> iso3Languages;
    private static Map<String, String> iso3Countries;

    /** "hi-IN" style, or "" when {@code tag} is not a language tag. */
    static String normalize(String tag) {
        if (tag == null) {
            return "";
        }
        String[] bits = tag.trim().replace('_', '-').split("-", -1);
        if (bits.length == 0 || !letters(bits[0], 2, 3)) {
            return "";
        }
        String language = bits[0].toLowerCase(Locale.ROOT);
        if (language.length() == 3) {
            language = two(languages(), language);
        }
        String script = "";
        String region = "";
        for (int i = 1; i < bits.length; i++) {
            String b = bits[i];
            if (b.length() == 1) {
                break;                      // "x-…" and other extensions: the rest is not language
            }
            if (script.isEmpty() && region.isEmpty() && letters(b, 4, 4)) {
                script = b.substring(0, 1).toUpperCase(Locale.ROOT) + b.substring(1).toLowerCase(Locale.ROOT);
            } else if (region.isEmpty() && (letters(b, 2, 2) || digits(b, 3))) {
                region = b.toUpperCase(Locale.ROOT);
            } else if (region.isEmpty() && letters(b, 3, 3)) {
                String r = two(countries(), b.toUpperCase(Locale.ROOT));
                if (r.length() == 2) {
                    region = r;
                }
            } else {
                break;                      // a variant: not used for choosing
            }
        }
        StringBuilder out = new StringBuilder(language);
        if (!script.isEmpty()) {
            out.append('-').append(script);
        }
        if (!region.isEmpty()) {
            out.append('-').append(region);
        }
        return out.toString();
    }

    /** "hi" of "hi-IN"; "" for "". */
    static String language(String normalized) {
        int dash = normalized.indexOf('-');
        return dash < 0 ? normalized : normalized.substring(0, dash);
    }

    /** "IN" of "hi-IN" or of "hi-Deva-IN"; "" when there is none. */
    static String region(String normalized) {
        String[] bits = normalized.split("-");
        String last = bits[bits.length - 1];
        return bits.length > 1 && (last.length() == 2 || last.length() == 3) && !Character.isLowerCase(last.charAt(0))
                ? last : "";
    }

    private static boolean letters(String s, int min, int max) {
        if (s.length() < min || s.length() > max) {
            return false;
        }
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (!(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z')) {
                return false;
            }
        }
        return true;
    }

    private static boolean digits(String s, int n) {
        if (s.length() != n) {
            return false;
        }
        for (int i = 0; i < n; i++) {
            if (s.charAt(i) < '0' || s.charAt(i) > '9') {
                return false;
            }
        }
        return true;
    }

    /** The two-letter code for a three-letter one ("hin" → "hi"); the code itself when there is none. */
    private static String two(Map<String, String> map, String three) {
        String t = map.get(three);
        return t == null ? three : t;
    }

    private static synchronized Map<String, String> languages() {
        if (iso3Languages == null) {
            Map<String, String> m = new HashMap<>();
            for (String two : Locale.getISOLanguages()) {
                try {
                    String three = Locale.forLanguageTag(two).getISO3Language();
                    if (three.length() == 3) {
                        m.put(three.toLowerCase(Locale.ROOT), two);
                    }
                } catch (RuntimeException ignored) {
                    // no three-letter code for this one
                }
            }
            iso3Languages = m;
        }
        return iso3Languages;
    }

    private static synchronized Map<String, String> countries() {
        if (iso3Countries == null) {
            Map<String, String> m = new HashMap<>();
            for (String two : Locale.getISOCountries()) {
                try {
                    String three = Locale.forLanguageTag("und-" + two).getISO3Country();
                    if (three.length() == 3) {
                        m.put(three.toUpperCase(Locale.ROOT), two);
                    }
                } catch (RuntimeException ignored) {
                    // no three-letter code for this one
                }
            }
            iso3Countries = m;
        }
        return iso3Countries;
    }
}
