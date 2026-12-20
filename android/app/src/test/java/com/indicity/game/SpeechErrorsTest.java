package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;

import org.junit.Test;

import java.util.Arrays;
import java.util.List;

/**
 * The numbers in SpeechErrors are checked against Android's own constants (the compiler copies
 * those numbers in, so this runs on any computer).
 */
public class SpeechErrorsTest {

    private static final List<String> DESIGN = Arrays.asList(
            "not-allowed", "no-speech", "network", "aborted", "service-not-allowed", "audio-capture");

    @Test
    public void listeningErrorsHaveTheWebSpeechNames() {
        assertEquals("network", SpeechErrors.listen(SpeechRecognizer.ERROR_NETWORK_TIMEOUT));
        assertEquals("network", SpeechErrors.listen(SpeechRecognizer.ERROR_NETWORK));
        assertEquals("audio-capture", SpeechErrors.listen(SpeechRecognizer.ERROR_AUDIO));
        assertEquals("network", SpeechErrors.listen(SpeechRecognizer.ERROR_SERVER));
        assertEquals("aborted", SpeechErrors.listen(SpeechRecognizer.ERROR_CLIENT));
        assertEquals("no-speech", SpeechErrors.listen(SpeechRecognizer.ERROR_SPEECH_TIMEOUT));
        assertEquals("no-speech", SpeechErrors.listen(SpeechRecognizer.ERROR_NO_MATCH));
        assertEquals("service-not-allowed", SpeechErrors.listen(SpeechRecognizer.ERROR_RECOGNIZER_BUSY));
        assertEquals("not-allowed", SpeechErrors.listen(SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS));
        assertEquals("network", SpeechErrors.listen(SpeechRecognizer.ERROR_TOO_MANY_REQUESTS));
        assertEquals("network", SpeechErrors.listen(SpeechRecognizer.ERROR_SERVER_DISCONNECTED));
        assertEquals("service-not-allowed", SpeechErrors.listen(SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED));
        assertEquals("service-not-allowed", SpeechErrors.listen(SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE));
        assertEquals("service-not-allowed", SpeechErrors.listen(SpeechRecognizer.ERROR_CANNOT_CHECK_SUPPORT));
        assertEquals("service-not-allowed",
                SpeechErrors.listen(SpeechRecognizer.ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS));
        assertEquals("aborted", SpeechErrors.listen(999));
    }

    @Test
    public void everyListeningErrorIsOneOfTheDesignsNames() {
        for (int code = -5; code < 40; code++) {
            assertTrue(code + " → " + SpeechErrors.listen(code), DESIGN.contains(SpeechErrors.listen(code)));
        }
        assertTrue(DESIGN.containsAll(Arrays.asList(SpeechErrors.NOT_ALLOWED, SpeechErrors.NO_SPEECH,
                SpeechErrors.NETWORK, SpeechErrors.ABORTED, SpeechErrors.SERVICE_NOT_ALLOWED,
                SpeechErrors.AUDIO_CAPTURE)));
    }

    @Test
    public void speakingErrorsHaveTheWebSpeechNames() {
        assertEquals("synthesis-failed", SpeechErrors.speak(TextToSpeech.ERROR));
        assertEquals("synthesis-failed", SpeechErrors.speak(TextToSpeech.ERROR_SYNTHESIS));
        assertEquals("synthesis-failed", SpeechErrors.speak(TextToSpeech.ERROR_SERVICE));
        assertEquals("audio-busy", SpeechErrors.speak(TextToSpeech.ERROR_OUTPUT));
        assertEquals("network", SpeechErrors.speak(TextToSpeech.ERROR_NETWORK));
        assertEquals("network", SpeechErrors.speak(TextToSpeech.ERROR_NETWORK_TIMEOUT));
        assertEquals("invalid-argument", SpeechErrors.speak(TextToSpeech.ERROR_INVALID_REQUEST));
        assertEquals("voice-unavailable", SpeechErrors.speak(TextToSpeech.ERROR_NOT_INSTALLED_YET));
        assertEquals("synthesis-failed", SpeechErrors.speak(-100));
    }
}
