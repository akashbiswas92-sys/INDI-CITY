package com.indicity.game;

/**
 * Android's speech error numbers in the words of the Web Speech API, which the game's stand-ins
 * (game/src/app.js) hand on as the "error" of the browser's own events.
 *
 * The numbers are written out here (with the name of each constant) instead of read from the
 * Android classes: several are newer than the oldest Android this app runs on, and this way the
 * unit tests run on any computer.
 */
final class SpeechErrors {

    private SpeechErrors() {
    }

    // ---- the names the page gets for listening (the design's list) ----
    static final String NOT_ALLOWED = "not-allowed";
    static final String NO_SPEECH = "no-speech";
    static final String NETWORK = "network";
    static final String ABORTED = "aborted";
    static final String SERVICE_NOT_ALLOWED = "service-not-allowed";
    static final String AUDIO_CAPTURE = "audio-capture";

    // ---- the names the page gets for speaking (SpeechSynthesisErrorEvent.error) ----
    static final String INTERRUPTED = "interrupted";
    static final String SYNTHESIS_UNAVAILABLE = "synthesis-unavailable";
    static final String SYNTHESIS_FAILED = "synthesis-failed";
    static final String AUDIO_BUSY = "audio-busy";
    static final String INVALID_ARGUMENT = "invalid-argument";
    static final String VOICE_UNAVAILABLE = "voice-unavailable";

    /** android.speech.SpeechRecognizer.ERROR_* to the Web Speech name. */
    static String listen(int code) {
        switch (code) {
            case 1:     // ERROR_NETWORK_TIMEOUT
            case 2:     // ERROR_NETWORK
            case 4:     // ERROR_SERVER
            case 10:    // ERROR_TOO_MANY_REQUESTS (Android 12)
            case 11:    // ERROR_SERVER_DISCONNECTED (Android 12)
                return NETWORK;
            case 3:     // ERROR_AUDIO: the microphone could not be opened
                return AUDIO_CAPTURE;
            case 6:     // ERROR_SPEECH_TIMEOUT: nothing was said
            case 7:     // ERROR_NO_MATCH: nothing was understood
                return NO_SPEECH;
            case 9:     // ERROR_INSUFFICIENT_PERMISSIONS
                return NOT_ALLOWED;
            case 8:     // ERROR_RECOGNIZER_BUSY: another app is listening
            case 12:    // ERROR_LANGUAGE_NOT_SUPPORTED (Android 13)
            case 13:    // ERROR_LANGUAGE_UNAVAILABLE (Android 13)
            case 14:    // ERROR_CANNOT_CHECK_SUPPORT (Android 14)
            case 15:    // ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS (Android 14)
                return SERVICE_NOT_ALLOWED;
            case 5:     // ERROR_CLIENT: the listening was ended on this side
            default:
                return ABORTED;
        }
    }

    /** android.speech.tts.TextToSpeech.ERROR_* to the Web Speech name. */
    static String speak(int code) {
        switch (code) {
            case -5:    // ERROR_OUTPUT: the sound could not be played
                return AUDIO_BUSY;
            case -6:    // ERROR_NETWORK
            case -7:    // ERROR_NETWORK_TIMEOUT
                return NETWORK;
            case -8:    // ERROR_INVALID_REQUEST
                return INVALID_ARGUMENT;
            case -9:    // ERROR_NOT_INSTALLED_YET: the voice is still being downloaded
                return VOICE_UNAVAILABLE;
            case -1:    // ERROR
            case -3:    // ERROR_SYNTHESIS
            case -4:    // ERROR_SERVICE
            default:
                return SYNTHESIS_FAILED;
        }
    }
}
