package com.indicity.game;

import java.util.ArrayList;
import java.util.List;

/**
 * Cuts a long line into pieces the phone's voice engine accepts
 * (TextToSpeech.getMaxSpeechInputLength(), 4000 signs on most phones).
 *
 * Child safety: the pieces put together again are exactly the text that was handed in. Nothing is
 * added, dropped, changed or moved; a cut only ever falls between two signs. (Pieces that hold
 * nothing but spaces are left out by {@link #parts}: there is nothing in them to say.)
 *
 * Where it cuts, best first: after the end of a sentence (. ! ? । ॥ … or a new line) in the last two
 * thirds of the room; else between two words; else after any sentence end; else, for a run of
 * letters with no space at all, as late as possible but never inside one sign made of two
 * (emoji) and never in front of a vowel sign or other mark that belongs to the letter before it.
 *
 * Plain Java: the unit tests run it on any computer.
 */
final class SpeechText {

    private SpeechText() {
    }

    /** The pieces in order; empty for an empty text. Every piece is at most {@code max} signs. */
    static List<String> split(String text, int max) {
        List<String> out = new ArrayList<>();
        if (text == null || text.isEmpty()) {
            return out;
        }
        int room = Math.max(8, max);
        int start = 0;
        int n = text.length();
        while (n - start > room) {
            int end = cut(text, start, start + room);
            out.add(text.substring(start, end));
            start = end;
        }
        out.add(text.substring(start));
        return out;
    }

    /** {@link #split}, without the pieces that hold nothing to say (only spaces). */
    static List<String> parts(String text, int max) {
        List<String> out = new ArrayList<>();
        for (String p : split(text, max)) {
            if (!p.trim().isEmpty()) {
                out.add(p);
            }
        }
        return out;
    }

    /** True when there is nothing to say: no text, or only spaces. */
    static boolean blank(String text) {
        return text == null || text.trim().isEmpty();
    }

    /**
     * Where to end the piece that starts at {@code start}: a place p with start &lt; p &lt;= limit,
     * so the piece is text[start, p). {@code limit} is inside the text (there is more after it).
     */
    private static int cut(String t, int start, int limit) {
        int sentence = -1;
        int word = -1;
        for (int p = limit; p > start; p--) {
            char before = t.charAt(p - 1);
            char after = t.charAt(p);
            boolean gap = isSpace(before) && !isSpace(after);
            if (gap && word < 0) {
                word = p;
            }
            if (sentence < 0 && (gap && sentenceEndsBefore(t, start, p) || closesWithoutSpace(before) && !isSpace(after))) {
                sentence = p;
            }
            if (sentence >= 0 && word >= 0) {
                break;
            }
        }
        int room = limit - start;
        if (sentence > start && sentence - start >= room / 3) {
            return sentence;
        }
        if (word > start) {
            return word;
        }
        if (sentence > start) {
            return sentence;
        }
        return hardCut(t, start, limit);
    }

    /** No space anywhere: as late as possible, but never inside one sign or before a mark. */
    private static int hardCut(String t, int start, int limit) {
        int p = limit;
        while (p > start + 1 && !goodHardCut(t, p)) {
            p--;
        }
        return p > start + 1 || goodHardCut(t, p) ? p : limit;
    }

    private static boolean goodHardCut(String t, int p) {
        char before = t.charAt(p - 1);
        char after = t.charAt(p);
        if (Character.isHighSurrogate(before) && Character.isLowSurrogate(after)) {
            return false;                   // the two halves of one sign (an emoji)
        }
        if (after == '\u200d' || after == '\u200c' || before == '\u200d' || before == '\u200c') {
            return false;                   // joiners hold two signs together
        }
        int type = Character.getType(after);
        if (type == Character.NON_SPACING_MARK || type == Character.COMBINING_SPACING_MARK
                || type == Character.ENCLOSING_MARK) {
            return false;                   // a vowel sign (ि ा) or mark belongs to the letter before it
        }
        return !(after >= '\ufe00' && after <= '\ufe0f');   // emoji style signs
    }

    /** The last sign before the run of spaces that ends at p ends a sentence, or the run holds a new line. */
    private static boolean sentenceEndsBefore(String t, int start, int p) {
        int i = p - 1;
        while (i >= start && isSpace(t.charAt(i))) {
            if (t.charAt(i) == '\n' || t.charAt(i) == '\r') {
                return true;
            }
            i--;
        }
        if (i < start) {
            return false;
        }
        // closing quotes and brackets may follow the full stop: "Chalo." / (Haan!)
        while (i > start && isCloser(t.charAt(i))) {
            i--;
        }
        return endsSentence(t.charAt(i));
    }

    private static boolean endsSentence(char c) {
        return c == '.' || c == '!' || c == '?' || c == '\u0964' || c == '\u0965' || c == '\u2026'
                || c == ';' || closesWithoutSpace(c);
    }

    /** Sentence ends of scripts that write no space after them (。！？). */
    private static boolean closesWithoutSpace(char c) {
        return c == '\u3002' || c == '\uff01' || c == '\uff1f';
    }

    private static boolean isCloser(char c) {
        return c == '"' || c == '\'' || c == ')' || c == ']' || c == '\u201d' || c == '\u2019' || c == '\u00bb';
    }

    private static boolean isSpace(char c) {
        return Character.isWhitespace(c);
    }
}
