package com.indicity.game;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * The phone's own voice (android.speech.tts.TextToSpeech) and its speech recognition
 * (android.speech.SpeechRecognizer), for the game's stand-ins of window.speechSynthesis and
 * window.webkitSpeechRecognition (game/src/app.js).
 *
 * Child safety: a voice may only ever speak exactly the text it is handed. Nothing in this class
 * adds, changes or makes up words: a long line is only cut into pieces between two signs
 * ({@link SpeechText}), and the pieces are said one after the other. The checks live in the game,
 * above every voice.
 *
 * What the rest of the app relies on:
 * - the constructor, called once from MainActivity.onCreate on the main thread. It starts the voice
 *   engine (that takes a moment: lines asked for meanwhile wait for it) but never asks the player
 *   anything: the microphone is asked for only when the player first taps the 🎤 (listenStart);
 * - {@link Bridge.Voice}: ttsAvailable(), listenAvailable() and voicesJson() may be called from ANY
 *   thread and answer at once from volatile fields; all other methods run on the main thread;
 * - onResume(), onPause(), onDestroy(), onPageReset() and onRequestPermissionsResult(), called by
 *   MainActivity on the main thread;
 * - news for the page goes out through {@link PageEvents#send}:
 *   {"type":"voices"} when the voice list is ready or changed;
 *   {"type":"tts","id":7,"ev":"start"|"end"|"error","error":"…"}: every line gets at most one
 *   start and exactly one end or error ({@link Utterances});
 *   {"type":"listen","id":3,"ev":"start"|"result"|"end"|"error","text":"…","final":true|false,"error":"…"}:
 *   every session ends with exactly one "end" ({@link Hearing}).
 *
 * Request codes 200 to 299 of requestPermissions belong to this class.
 */
final class Speech implements Bridge.Voice {

    private static final String TAG = MainActivity.TAG;

    /** requestPermissions code for the microphone. */
    static final int REQUEST_MICROPHONE = 200;

    /** After listenStop(), how long the recognizer may take to give the words before the session just ends. */
    private static final long STOP_ANSWER_MS = 8_000;

    private final MainActivity activity;
    private final PageEvents events;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Utterances lines;
    private final Hearing ears;

    private boolean destroyed;
    private boolean resumed;

    // ---------------------------------------------------------------- speaking (main thread unless volatile)

    private TextToSpeech tts;               // null when there is no engine (yet, or it failed)
    private boolean ttsReady;               // the engine came up
    private boolean ttsStarting;            // waiting for the engine's answer
    private volatile boolean ttsUp;         // the "tts" capability: read by the bridge's thread
    private volatile String voicesJson = "[]";
    private List<Voices.Info> voiceInfos = Collections.emptyList();
    private List<Voice> voiceObjects = Collections.emptyList();
    private String defaultVoiceName;
    private String voiceInUse;              // the name last handed to setVoice, so it is set only on a change
    private Line waiting;                   // a line asked for before the engine was ready

    /** A line as the page handed it over. */
    private static final class Line {
        final List<String> pieces;
        final String[] engineIds;
        final String voiceName;
        final String lang;
        final float rate;
        final float pitch;
        final float volume;

        Line(List<String> pieces, String[] engineIds, String voiceName, String lang, float rate, float pitch, float volume) {
            this.pieces = pieces;
            this.engineIds = engineIds;
            this.voiceName = voiceName;
            this.lang = lang;
            this.rate = rate;
            this.pitch = pitch;
            this.volume = volume;
        }
    }

    // ---------------------------------------------------------------- listening (main thread unless volatile)

    private volatile boolean listenUp;      // the "listen" capability: read by the bridge's thread
    private SpeechRecognizer recognizer;    // the one session that is listening, or null
    private Ask asking;                     // waiting for the player's answer about the microphone
    private Ask startWhenBack;              // the player said yes while the app was not in front
    private final Runnable stopTimeout = this::stopTookTooLong;

    /** A listenStart as the page asked for it. */
    private static final class Ask {
        final int id;
        final String lang;
        final boolean interim;

        Ask(int id, String lang, boolean interim) {
            this.id = id;
            this.lang = lang;
            this.interim = interim;
        }
    }

    Speech(MainActivity activity, PageEvents events) {
        this.activity = activity;
        this.events = events;
        this.lines = new Utterances((id, ev, error) -> events.send("tts", "id", id, "ev", ev, "error", error));
        this.ears = new Hearing((id, ev, text, isFinal, error) ->
                events.send("listen", "id", id, "ev", ev, "text", text, "final", isFinal, "error", error));
        listenUp = recognitionAvailable();
        startEngine();
    }

    // ================================================================ Bridge.Voice

    @Override
    public boolean ttsAvailable() {
        return ttsUp;
    }

    @Override
    public boolean listenAvailable() {
        return listenUp;
    }

    @Override
    public String voicesJson() {
        return voicesJson;
    }

    @Override
    public void speak(int id, String text, String voiceName, String lang, float rate, float pitch, float volume) {
        if (destroyed) {
            return;
        }
        waiting = null;
        List<String> pieces = SpeechText.parts(text, maxPiece());
        String[] ids = lines.begin(id, pieces.size());   // ends the line before it; nothing to say: "end" at once
        if (ids.length == 0) {
            if (ttsReady) {
                tts.stop();                 // the line before it may still be sounding
            }
            return;
        }
        Line line = new Line(pieces, ids, voiceName, lang,
                clamp(rate, 0.1f, 10f, 1f), clamp(pitch, 0.1f, 2f, 1f), clamp(volume, 0f, 1f, 1f));
        if (ttsReady) {
            say(line);
        } else if (ttsStarting) {
            waiting = line;                 // said as soon as the engine is ready
        } else {
            lines.fail(SpeechErrors.SYNTHESIS_UNAVAILABLE);
        }
    }

    @Override
    public void stopSpeaking() {
        waiting = null;
        lines.interrupt();                  // "end" for the line that was speaking
        if (ttsReady) {
            tts.stop();
        }
    }

    @Override
    public void listenStart(int id, String lang, boolean interim) {
        if (destroyed) {
            return;
        }
        endListening();                     // one session at a time: the one before it ends ("aborted")
        ears.begin(id, interim);
        Ask ask = new Ask(id, LangTags.normalize(lang), interim);
        listenUp = recognitionAvailable();
        if (!listenUp) {
            ears.error(SpeechErrors.SERVICE_NOT_ALLOWED);
            return;
        }
        if (!resumed) {
            ears.error(SpeechErrors.ABORTED);  // the app is not in front: nobody is there to talk
            return;
        }
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            asking = ask;                   // asked only now, when the player taps the 🎤
            try {
                activity.requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, REQUEST_MICROPHONE);
            } catch (RuntimeException e) {
                asking = null;
                ears.error(SpeechErrors.NOT_ALLOWED);
            }
            return;
        }
        startRecognizer(ask);
    }

    @Override
    public void listenStop() {
        if (asking != null || startWhenBack != null) {
            asking = null;                  // the player's answer no longer matters (and is not waited for)
            startWhenBack = null;
            ears.stopped();
            return;
        }
        if (recognizer != null) {
            try {
                recognizer.stopListening(); // the words come through onResults (or onError)
                main.removeCallbacks(stopTimeout);
                main.postDelayed(stopTimeout, STOP_ANSWER_MS);
            } catch (RuntimeException e) {
                destroyRecognizer();
                ears.stopped();
            }
        }
    }

    @Override
    public void listenAbort() {
        endListening();
    }

    // ================================================================ called by MainActivity

    /** The app came to the front. */
    void onResume() {
        resumed = true;
        if (destroyed) {
            return;
        }
        listenUp = recognitionAvailable();
        if (ttsReady) {
            readVoices(true);               // the player may have added a voice meanwhile
        } else if (tts == null && !ttsStarting) {
            startEngine();                  // there was no engine before: the player may have added one
        }
        Ask ask = startWhenBack;
        startWhenBack = null;
        if (ask != null && ears.is(ask.id)) {
            startRecognizer(ask);
        }
    }

    /**
     * The app left the front: stop speaking, end and destroy the recognizer. A question about the
     * microphone that is open stays open (asking itself pauses the app).
     */
    void onPause() {
        resumed = false;
        if (destroyed) {
            return;
        }
        stopSpeaking();
        if (recognizer != null) {
            destroyRecognizer();
            ears.abort();
        }
    }

    /**
     * The page is gone or is loading again (reload, rebuild after Android closed it): whatever was
     * being said or heard belonged to the old page. Stop it; send no events for it.
     */
    void onPageReset() {
        waiting = null;
        lines.forget();
        if (ttsReady) {
            tts.stop();
        }
        asking = null;
        startWhenBack = null;
        destroyRecognizer();
        ears.forget();
    }

    /** The player's answer to a permission question this class asked (request codes 200 to 299). */
    void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode != REQUEST_MICROPHONE) {
            return;
        }
        Ask ask = asking;
        asking = null;
        if (ask == null || destroyed || !ears.is(ask.id)) {
            return;                         // stopped, aborted or replaced meanwhile
        }
        boolean yes = grantResults != null && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        if (!yes) {
            ears.error(SpeechErrors.NOT_ALLOWED);
        } else if (resumed) {
            startRecognizer(ask);
        } else {
            startWhenBack = ask;            // Android answers just before the app is in front again
        }
    }

    /** The Activity is going away: shut the engines down. */
    void onDestroy() {
        destroyed = true;
        waiting = null;
        lines.forget();
        ears.forget();
        asking = null;
        startWhenBack = null;
        destroyRecognizer();
        main.removeCallbacksAndMessages(null);
        ttsUp = false;
        ttsReady = false;
        ttsStarting = false;
        voicesJson = "[]";
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (RuntimeException e) {
                Log.w(TAG, "voice engine did not shut down", e);
            }
            tts = null;
        }
    }

    // ================================================================ the voice engine

    private void startEngine() {
        ttsStarting = true;
        final TextToSpeech[] made = new TextToSpeech[1];
        try {
            // The answer comes on the main thread, or (no engine at all) at once inside the
            // constructor: in both cases it is handled after this, through the main thread.
            made[0] = new TextToSpeech(activity.getApplicationContext(),
                    status -> main.post(() -> onEngineAnswer(made[0], status)));
            tts = made[0];
        } catch (RuntimeException e) {
            Log.w(TAG, "no voice engine", e);
            tts = null;
            ttsStarting = false;
        }
    }

    private void onEngineAnswer(TextToSpeech engine, int status) {
        if (engine == null || engine != tts || destroyed || ttsReady) {
            return;                         // an engine that was shut down meanwhile
        }
        ttsStarting = false;
        if (status != TextToSpeech.SUCCESS) {
            Log.w(TAG, "the voice engine did not start: " + status);
            ttsUp = false;
            try {
                engine.shutdown();
            } catch (RuntimeException ignored) {
                // it never started
            }
            tts = null;
            waiting = null;
            lines.fail(SpeechErrors.SYNTHESIS_UNAVAILABLE);
            return;
        }
        engine.setOnUtteranceProgressListener(new Progress());
        engine.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
        ttsReady = true;
        ttsUp = true;
        voiceInUse = null;
        readVoices(false);
        events.send("voices");
        Line line = waiting;
        waiting = null;
        if (line != null && lines.busy()) {
            say(line);
        }
    }

    /** Reads the engine's voices. {@code tell}: send "voices" when the list changed. */
    private void readVoices(boolean tell) {
        List<Voices.Info> infos = new ArrayList<>();
        List<Voice> objects = new ArrayList<>();
        String def = null;
        try {
            Set<Voice> all = tts.getVoices();
            if (all != null) {
                List<Voices.Info> raw = new ArrayList<>();
                List<Voice> rawObjects = new ArrayList<>();
                for (Voice v : all) {
                    if (v == null || v.getName() == null || v.getLocale() == null) {
                        continue;
                    }
                    Set<String> features = v.getFeatures();
                    if (features != null && features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
                        continue;           // listed, but not on the phone: it cannot speak
                    }
                    raw.add(new Voices.Info(v.getName(), v.getLocale().toLanguageTag(),
                            !v.isNetworkConnectionRequired(), v.getQuality()));
                    rawObjects.add(v);
                }
                // the page's order (by language, then name), with the engine's objects kept alongside
                for (Voices.Info info : Voices.sorted(raw)) {
                    infos.add(info);
                    objects.add(rawObjects.get(raw.indexOf(info)));
                }
            }
            Voice d = tts.getDefaultVoice();
            def = d == null ? null : d.getName();
        } catch (RuntimeException e) {
            Log.w(TAG, "the voice engine gave no voice list", e);   // some engines throw here
        }
        voiceInfos = infos;
        voiceObjects = objects;
        defaultVoiceName = def;
        String json = Voices.json(infos, def);
        boolean changed = !json.equals(voicesJson);
        voicesJson = json;
        if (tell && changed) {
            events.send("voices");
        }
    }

    /** Hands a line to the engine, piece after piece. */
    private void say(Line line) {
        try {
            chooseVoice(line.voiceName, line.lang);
            tts.setSpeechRate(line.rate);
            tts.setPitch(line.pitch);
            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, line.volume);
            for (int i = 0; i < line.pieces.size(); i++) {
                int r = tts.speak(line.pieces.get(i), i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD,
                        params, line.engineIds[i]);
                if (r != TextToSpeech.SUCCESS) {
                    Log.w(TAG, "the voice engine refused a line: " + r);
                    lines.fail(SpeechErrors.SYNTHESIS_FAILED);
                    restartEngine();        // usually its service went away; the next line gets a new one
                    return;
                }
            }
        } catch (RuntimeException e) {
            Log.w(TAG, "the voice engine refused a line", e);
            lines.fail(SpeechErrors.SYNTHESIS_FAILED);
            restartEngine();
        }
    }

    /** Shuts the engine down and starts a new one (it answers with a new "voices"). */
    private void restartEngine() {
        TextToSpeech old = tts;
        tts = null;
        ttsReady = false;
        ttsUp = false;
        if (old != null) {
            try {
                old.stop();
                old.shutdown();
            } catch (RuntimeException ignored) {
                // it is gone already
            }
        }
        startEngine();
    }

    /** The voice by exact name, else the best for the language, else the engine's default. */
    private void chooseVoice(String name, String lang) {
        int i = Voices.pick(voiceInfos, name, lang, defaultVoiceName);
        Voice v = i >= 0 ? voiceObjects.get(i) : null;
        if (v == null) {
            Voice d = tts.getDefaultVoice();
            if (d == null) {
                String tag = LangTags.normalize(lang);
                if (!tag.isEmpty() && !tag.equals(voiceInUse)) {
                    tts.setLanguage(Locale.forLanguageTag(tag));   // an engine without a voice list
                    voiceInUse = tag;
                }
                return;
            }
            v = d;
        }
        if (!v.getName().equals(voiceInUse) && tts.setVoice(v) == TextToSpeech.SUCCESS) {
            voiceInUse = v.getName();
        }
    }

    /** The engine's callbacks come on its own thread: each is moved to the main thread. */
    private final class Progress extends UtteranceProgressListener {
        @Override
        public void onStart(String utteranceId) {
            main.post(() -> lines.onStart(utteranceId));
        }

        @Override
        public void onDone(String utteranceId) {
            main.post(() -> lines.onDone(utteranceId));
        }

        /** Older engines call only this one; it must be there (deliberate use of an old call). */
        @Override
        @SuppressWarnings("deprecation")
        public void onError(String utteranceId) {
            onError(utteranceId, TextToSpeech.ERROR);
        }

        @Override
        public void onError(String utteranceId, int errorCode) {
            main.post(() -> {
                if (lines.onError(utteranceId, SpeechErrors.speak(errorCode)) && ttsReady) {
                    tts.stop();             // the rest of a long line is not said either
                }
            });
        }

        @Override
        public void onStop(String utteranceId, boolean interrupted) {
            main.post(() -> lines.onStopped(utteranceId));
        }
    }

    private static int maxPiece() {
        try {
            return TextToSpeech.getMaxSpeechInputLength();
        } catch (RuntimeException e) {
            return 4000;
        }
    }

    private static float clamp(float f, float lo, float hi, float otherwise) {
        if (Float.isNaN(f) || Float.isInfinite(f)) {
            return otherwise;
        }
        return Math.max(lo, Math.min(hi, f));
    }

    // ================================================================ the recognizer

    private boolean recognitionAvailable() {
        try {
            return SpeechRecognizer.isRecognitionAvailable(activity);
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Ends what is being heard or waited for: "aborted", then "end". */
    private void endListening() {
        asking = null;
        startWhenBack = null;
        if (recognizer != null) {
            try {
                recognizer.cancel();
            } catch (RuntimeException ignored) {
                // it is destroyed next anyway
            }
        }
        destroyRecognizer();
        ears.abort();
    }

    private void startRecognizer(Ask ask) {
        destroyRecognizer();
        final SpeechRecognizer r;
        try {
            r = SpeechRecognizer.createSpeechRecognizer(activity);
        } catch (RuntimeException e) {
            Log.w(TAG, "no speech recognizer", e);
            ears.error(SpeechErrors.SERVICE_NOT_ALLOWED);
            return;
        }
        if (r == null) {
            ears.error(SpeechErrors.SERVICE_NOT_ALLOWED);
            return;
        }
        recognizer = r;
        r.setRecognitionListener(new Heard(r));
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        if (!ask.lang.isEmpty()) {
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, ask.lang);
        }
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, ask.interim);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, activity.getPackageName());
        try {
            r.startListening(intent);
        } catch (RuntimeException e) {
            Log.w(TAG, "the speech recognizer did not start", e);
            destroyRecognizer();
            ears.error(SpeechErrors.AUDIO_CAPTURE);
        }
    }

    /** listenStop() was not answered in time: the session just ends. */
    private void stopTookTooLong() {
        if (recognizer != null) {
            destroyRecognizer();
            ears.stopped();
        }
    }

    private void destroyRecognizer() {
        main.removeCallbacks(stopTimeout);
        SpeechRecognizer r = recognizer;
        recognizer = null;
        if (r != null) {
            try {
                r.destroy();
            } catch (RuntimeException ignored) {
                // its service is gone already
            }
        }
    }

    /** First words of a result bundle, or "". */
    private static String words(Bundle results) {
        if (results == null) {
            return "";
        }
        ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (list == null) {
            return "";
        }
        for (String s : list) {
            if (s != null && !s.isEmpty()) {
                return s;
            }
        }
        return "";
    }

    /** One recognizer's callbacks (on the main thread). Anything from a recognizer that is no longer the one is ignored. */
    private final class Heard implements RecognitionListener {
        private final SpeechRecognizer mine;

        Heard(SpeechRecognizer mine) {
            this.mine = mine;
        }

        private boolean current() {
            return mine == recognizer && !destroyed;
        }

        @Override
        public void onReadyForSpeech(Bundle params) {
            if (current()) {
                ears.ready();
            }
        }

        @Override
        public void onPartialResults(Bundle partialResults) {
            if (current()) {
                ears.partial(words(partialResults));
            }
        }

        @Override
        public void onResults(Bundle results) {
            if (current()) {
                destroyRecognizer();
                ears.results(words(results));
            }
        }

        @Override
        public void onError(int error) {
            if (current()) {
                destroyRecognizer();
                ears.error(SpeechErrors.listen(error));
            }
        }

        @Override
        public void onBeginningOfSpeech() {
            // the game does not use it
        }

        @Override
        public void onRmsChanged(float rmsdB) {
            // the game does not use it
        }

        @Override
        public void onBufferReceived(byte[] buffer) {
            // the game does not use it
        }

        @Override
        public void onEndOfSpeech() {
            // the words come with onResults
        }

        @Override
        public void onEvent(int eventType, Bundle params) {
            // nothing the game uses
        }
    }
}
