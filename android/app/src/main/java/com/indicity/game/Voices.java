package com.indicity.game;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * The phone's voices as the page sees them, and which one speaks a line.
 *
 * The list for the page (ttsVoices()):
 *   [{"name":"hi-in-x-hia-local","lang":"hi-IN","local":true,"def":false}, …]
 *
 * Which voice speaks: the one with exactly the asked name; else the best one for the asked
 * language ("hi-IN": a hi-IN voice, else another Hindi one; one that works without the internet
 * first, then the phone's default, then the better sounding); else none (-1), and the engine's
 * default speaks.
 *
 * Plain Java (org.json is part of Android; the unit tests bring their own): runs on any computer.
 */
final class Voices {

    private Voices() {
    }

    /** One voice of the engine, as far as choosing goes. */
    static final class Info {
        final String name;
        final String lang;                  // normalized ({@link LangTags#normalize}), may be ""
        final boolean local;                // works without the internet
        final int quality;                  // android.speech.tts.Voice.QUALITY_*: 100 (very low) to 500 (very high)

        Info(String name, String lang, boolean local, int quality) {
            this.name = name == null ? "" : name;
            this.lang = LangTags.normalize(lang);
            this.local = local;
            this.quality = quality;
        }
    }

    /** The list in a fixed order (by language, then name), so the page sees the same list each time. */
    static List<Info> sorted(List<Info> voices) {
        List<Info> out = new ArrayList<>();
        for (Info v : voices) {
            if (v != null && !v.name.isEmpty()) {
                out.add(v);
            }
        }
        out.sort(Comparator.comparing((Info v) -> v.lang).thenComparing(v -> v.name));
        return out;
    }

    /** The page's list. {@code defaultName} is the engine's default voice, or null. */
    static String json(List<Info> voices, String defaultName) {
        JSONArray a = new JSONArray();
        try {
            for (Info v : voices) {
                a.put(new JSONObject()
                        .put("name", v.name)
                        .put("lang", v.lang)
                        .put("local", v.local)
                        .put("def", v.name.equals(defaultName)));
            }
        } catch (JSONException ignored) {
            // cannot happen: the keys are fixed and the values are text and true/false
        }
        return a.toString();
    }

    /**
     * Which voice speaks a line.
     *
     * @param name        the name the page asked for ("" for none)
     * @param lang        the language the page asked for ("hi-IN"; "" for none)
     * @param defaultName the engine's default voice, or null
     * @return the place in {@code voices}, or -1 for "let the engine's default speak"
     */
    static int pick(List<Info> voices, String name, String lang, String defaultName) {
        if (name != null && !name.isEmpty()) {
            for (int i = 0; i < voices.size(); i++) {
                if (voices.get(i).name.equals(name)) {
                    return i;
                }
            }
        }
        String want = LangTags.normalize(lang);
        if (want.isEmpty()) {
            return -1;
        }
        int best = -1;
        int bestScore = 0;
        for (int i = 0; i < voices.size(); i++) {
            Info v = voices.get(i);
            int fit = fit(want, v.lang);
            if (fit == 0) {
                continue;
            }
            int score = fit * 10_000
                    + (v.local ? 2_000 : 0)
                    + (v.name.equals(defaultName) ? 1_000 : 0)
                    + Math.max(0, Math.min(999, v.quality));
            if (score > bestScore) {
                best = i;
                bestScore = score;
            }
        }
        return best;
    }

    /**
     * How well a voice's language fits the wanted one: 4 the same tag, 3 the same language and
     * region, 2 the same language where one of them names no region, 1 the same language
     * elsewhere ("en-US" for "en-IN"), 0 another language.
     */
    static int fit(String want, String have) {
        if (want.isEmpty() || have.isEmpty()) {
            return 0;
        }
        if (want.equalsIgnoreCase(have)) {
            return 4;
        }
        if (!LangTags.language(want).equals(LangTags.language(have))) {
            return 0;
        }
        String wr = LangTags.region(want);
        String hr = LangTags.region(have);
        if (!wr.isEmpty() && wr.equals(hr)) {
            return 3;
        }
        if (wr.isEmpty() || hr.isEmpty()) {
            return 2;
        }
        return 1;
    }
}
