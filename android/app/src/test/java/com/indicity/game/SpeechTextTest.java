package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.List;
import java.util.Random;

public class SpeechTextTest {

    private static String join(List<String> parts) {
        StringBuilder b = new StringBuilder();
        for (String p : parts) {
            b.append(p);
        }
        return b.toString();
    }

    private static void allFit(List<String> parts, int max) {
        for (String p : parts) {
            assertTrue("piece of " + p.length() + " signs", p.length() <= max);
            assertFalse("empty piece", p.isEmpty());
        }
    }

    @Test
    public void shortTextIsOnePieceUnchanged() {
        assertEquals(List.of("Namaste, kaise ho?"), SpeechText.split("Namaste, kaise ho?", 4000));
        assertEquals(List.of(" a "), SpeechText.split(" a ", 10));
        assertTrue(SpeechText.split("", 4000).isEmpty());
        assertTrue(SpeechText.split(null, 4000).isEmpty());
    }

    @Test
    public void exactlyTheRoomIsOnePiece() {
        String t = "x".repeat(4000);
        assertEquals(1, SpeechText.split(t, 4000).size());
        assertEquals(2, SpeechText.split(t + "y", 4000).size());
    }

    @Test
    public void cutsAfterASentence() {
        String t = "Pehla vakya hai. Doosra vakya thoda lamba hai aur yahan khatam";
        List<String> parts = SpeechText.split(t, 30);
        assertEquals(t, join(parts));
        assertEquals("Pehla vakya hai. ", parts.get(0));
        allFit(parts, 30);
    }

    @Test
    public void cutsAfterAHindiFullStop() {
        String t = "मैं ठीक हूँ। आप कैसे हैं और आज क्या कर रहे हैं";
        List<String> parts = SpeechText.split(t, 20);
        assertEquals(t, join(parts));
        assertEquals("मैं ठीक हूँ। ", parts.get(0));
        allFit(parts, 20);
    }

    @Test
    public void cutsBetweenWordsWhenNoSentenceEnds() {
        String t = "one two three four five six seven eight nine ten eleven twelve";
        List<String> parts = SpeechText.split(t, 16);
        assertEquals(t, join(parts));
        allFit(parts, 16);
        for (int i = 0; i < parts.size() - 1; i++) {
            assertTrue("ends between words: '" + parts.get(i) + "'", parts.get(i).endsWith(" "));
            assertFalse(parts.get(i + 1).startsWith(" "));
        }
    }

    @Test
    public void aSentenceEndTooEarlyLosesToALaterWordGap() {
        // the full stop is in the first third of the room: cutting there would make tiny pieces
        String t = "Ha. aaaa bbbb cccc dddd eeee ffff gggg";
        List<String> parts = SpeechText.split(t, 30);
        assertEquals(t, join(parts));
        assertTrue(parts.get(0).length() > 10);
    }

    @Test
    public void aClosingQuoteAfterTheFullStopStillEndsTheSentence() {
        String t = "He said \"Chalo.\" Then he walked all the way home slowly";
        List<String> parts = SpeechText.split(t, 30);
        assertEquals("He said \"Chalo.\" ", parts.get(0));
        assertEquals(t, join(parts));
    }

    @Test
    public void aNewLineEndsASentence() {
        String t = "line one is here\nline two is a bit longer than that";
        List<String> parts = SpeechText.split(t, 30);
        assertEquals("line one is here\n", parts.get(0));
        assertEquals(t, join(parts));
    }

    @Test
    public void noSpaceAtAllNeverSplitsAnEmojiOrAVowelSign() {
        String emoji = "\ud83c\udf06";
        String t = "a".repeat(9) + emoji + "b".repeat(20);
        for (int max = 8; max < 15; max++) {
            List<String> parts = SpeechText.split(t, max);
            assertEquals(t, join(parts));
            allFit(parts, max);
            for (String p : parts) {
                assertFalse(Character.isHighSurrogate(p.charAt(p.length() - 1)));
                assertFalse(Character.isLowSurrogate(p.charAt(0)));
            }
        }
        String hindi = "कि".repeat(30);           // letter + vowel sign, no spaces
        List<String> parts = SpeechText.split(hindi, 9);
        assertEquals(hindi, join(parts));
        for (String p : parts) {
            int type = Character.getType(p.charAt(0));
            assertFalse(type == Character.NON_SPACING_MARK || type == Character.COMBINING_SPACING_MARK);
        }
    }

    @Test
    public void partsLeaveOutWhatHoldsNothingToSay() {
        String t = " ".repeat(30) + "Bas itna hi.";
        List<String> parts = SpeechText.parts(t, 10);
        assertFalse(parts.isEmpty());
        for (String p : parts) {
            assertFalse(p.trim().isEmpty());
        }
        assertTrue(SpeechText.parts("   \n ", 4000).isEmpty());
        assertTrue(SpeechText.blank("  "));
        assertTrue(SpeechText.blank(null));
        assertFalse(SpeechText.blank(" a"));
    }

    @Test
    public void aLongLineComesBackExactly() {
        Random r = new Random(7);
        String[] words = {"Namaste", "bhai", "kaise", "ho", "?", "मैं", "ठीक", "हूँ।", "\ud83d\ude00", "ok.", "\n", "₹500", "\"haan!\""};
        for (int round = 0; round < 50; round++) {
            StringBuilder b = new StringBuilder();
            int n = 200 + r.nextInt(3000);
            while (b.length() < n) {
                b.append(words[r.nextInt(words.length)]).append(r.nextInt(5) == 0 ? "  " : " ");
            }
            String t = b.toString();
            int max = 20 + r.nextInt(400);
            List<String> parts = SpeechText.split(t, max);
            assertEquals(t, join(parts));
            allFit(parts, max);
        }
    }

    @Test
    public void tenThousandSignsInTheEnginesRoom() {
        String sentence = "Yeh ek lamba vakya hai jo baar baar aata hai. ";
        String t = sentence.repeat(10_000 / sentence.length() + 1);
        List<String> parts = SpeechText.split(t, 4000);
        assertEquals(t, join(parts));
        allFit(parts, 4000);
        assertEquals(3, parts.size());
        assertTrue(parts.get(0).endsWith(". "));
    }
}
