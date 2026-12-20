package com.indicity.game;

/**
 * Keeps the promise the page relies on for every line it hands over (ttsSpeak(id, …)):
 * at most one "start", and then exactly one "end" or one "error", whatever happens: the engine
 * finishes, fails, is stopped by ttsStop(), or is cut off by the next ttsSpeak().
 *
 * A long line is spoken in several pieces (see {@link SpeechText}); the page still hears ONE start
 * (when the first piece starts) and ONE end (when the last piece is done).
 *
 * One line at a time: a new line ends the one before it. A line that had started ends with "end";
 * one that had not started yet ends with the error "interrupted".
 *
 * The engine's callbacks name a piece by an id made here ("u12.0", "u12.1", …), never by the page's
 * number, so a late callback of an old line can never be taken for the new one.
 *
 * Plain Java, one thread (the main thread): the unit tests run it on any computer.
 */
final class Utterances {

    /** Where the news goes: {"type":"tts","id":7,"ev":"start"|"end"|"error","error":"…"}. */
    interface Sink {
        /** {@code error} is null unless {@code ev} is "error". */
        void tts(int id, String ev, String error);
    }

    private final Sink sink;
    private long serial;

    // the line being spoken (or waiting for the engine); none when pieces == null
    private int pageId;
    private String[] pieces;
    private boolean started;

    Utterances(Sink sink) {
        this.sink = sink;
    }

    /**
     * A new line. Whatever was being said ends first. A line of no pieces (nothing to say) ends at
     * once with "end".
     *
     * @return the engine ids for the pieces, in order (empty for nothing to say)
     */
    String[] begin(int id, int pieceCount) {
        interrupt();
        if (pieceCount <= 0) {
            sink.tts(id, "end", null);
            return new String[0];
        }
        serial++;
        String[] ids = new String[pieceCount];
        for (int i = 0; i < pieceCount; i++) {
            ids[i] = "u" + serial + "." + i;
        }
        pageId = id;
        pieces = ids;
        started = false;
        return ids.clone();
    }

    /** True while a line is being said or waits for the engine. */
    boolean busy() {
        return pieces != null;
    }

    /** The page's number of the line being said; only meaningful while {@link #busy()}. */
    int currentId() {
        return pageId;
    }

    /** Stopped (ttsStop, the app left the screen, a new line): "end" if it had started, else "interrupted". */
    void interrupt() {
        if (pieces == null) {
            return;
        }
        int id = pageId;
        boolean wasOn = started;
        clear();
        if (wasOn) {
            sink.tts(id, "end", null);
        } else {
            sink.tts(id, "error", SpeechErrors.INTERRUPTED);
        }
    }

    /** The line cannot be said (no engine, the engine refused it). */
    void fail(String error) {
        if (pieces == null) {
            return;
        }
        int id = pageId;
        clear();
        sink.tts(id, "error", error == null || error.isEmpty() ? SpeechErrors.SYNTHESIS_FAILED : error);
    }

    /** The page went away: forget the line, tell nobody. */
    void forget() {
        clear();
    }

    // ---- the engine's callbacks (already moved to the main thread) ----

    void onStart(String engineId) {
        if (piece(engineId) < 0) {
            return;
        }
        startOnce();
    }

    void onDone(String engineId) {
        int i = piece(engineId);
        if (i < 0 || i != pieces.length - 1) {
            return;                         // not ours, or not the last piece yet
        }
        startOnce();                        // an engine that never said "started": the page still hears both
        int id = pageId;
        clear();
        sink.tts(id, "end", null);
    }

    /**
     * A piece failed: the whole line fails.
     *
     * @return true when the line was ours and has more pieces queued in the engine, which should
     *     then be stopped
     */
    boolean onError(String engineId, String error) {
        int i = piece(engineId);
        if (i < 0) {
            return false;
        }
        boolean more = i < pieces.length - 1;
        fail(error);
        return more;
    }

    /** The engine dropped a piece (TextToSpeech.stop or a flush that was not ours): the line is over. */
    void onStopped(String engineId) {
        if (piece(engineId) >= 0) {
            interrupt();
        }
    }

    private void startOnce() {
        if (!started) {
            started = true;
            sink.tts(pageId, "start", null);
        }
    }

    private int piece(String engineId) {
        if (pieces == null || engineId == null) {
            return -1;
        }
        for (int i = 0; i < pieces.length; i++) {
            if (pieces[i].equals(engineId)) {
                return i;
            }
        }
        return -1;
    }

    private void clear() {
        pieces = null;
        started = false;
    }
}
