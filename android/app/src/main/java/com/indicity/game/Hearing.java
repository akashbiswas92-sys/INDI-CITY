package com.indicity.game;

/**
 * Keeps the promise the page relies on for every listenStart(id, …): the events
 *   {"type":"listen","id":3,"ev":"start"}                                 once, when the phone listens
 *   {"type":"listen","id":3,"ev":"result","text":"…","final":false}       words so far (only when asked)
 *   {"type":"listen","id":3,"ev":"result","text":"…","final":true}        the words
 *   {"type":"listen","id":3,"ev":"error","error":"no-speech"}             or what went wrong
 *   {"type":"listen","id":3,"ev":"end"}                                   ALWAYS, exactly once, last
 * as the browser's SpeechRecognition does: after the words, after an error, after a stop.
 *
 * One session at a time: a new one ends the one before it with "aborted".
 *
 * Plain Java, one thread (the main thread): the unit tests run it on any computer.
 */
final class Hearing {

    /** Where the news goes. {@code text} and {@code isFinal} only for "result", {@code error} only for "error". */
    interface Sink {
        void listen(int id, String ev, String text, Boolean isFinal, String error);
    }

    private final Sink sink;
    private boolean active;
    private boolean started;
    private boolean interim;
    private int id;

    Hearing(Sink sink) {
        this.sink = sink;
    }

    /** A new session; the one before it (if any) ends with "aborted". */
    void begin(int sessionId, boolean wantInterim) {
        abort();
        id = sessionId;
        interim = wantInterim;
        active = true;
        started = false;
    }

    /** True from {@link #begin} until the session's "end". */
    boolean active() {
        return active;
    }

    /** True while session {@code sessionId} is the one running. */
    boolean is(int sessionId) {
        return active && id == sessionId;
    }

    /** The phone is listening now. */
    void ready() {
        if (active && !started) {
            started = true;
            sink.listen(id, "start", null, null, null);
        }
    }

    /** Words so far; only passed on when the page asked for them. */
    void partial(String text) {
        if (!active || !interim || text == null || text.isEmpty()) {
            return;
        }
        ready();
        sink.listen(id, "result", text, Boolean.FALSE, null);
    }

    /** The words: the session is over. No words is the error "no-speech". */
    void results(String text) {
        if (!active) {
            return;
        }
        if (text == null || text.trim().isEmpty()) {
            error(SpeechErrors.NO_SPEECH);
            return;
        }
        ready();
        sink.listen(id, "result", text, Boolean.TRUE, null);
        end();
    }

    /** Something went wrong: the session is over. */
    void error(String name) {
        if (!active) {
            return;
        }
        sink.listen(id, "error", null, null, name == null || name.isEmpty() ? SpeechErrors.ABORTED : name);
        end();
    }

    /** Stopped before any words could come (for example while the player was still asked): just "end". */
    void stopped() {
        if (active) {
            end();
        }
    }

    /** Cancelled: "aborted", then "end". */
    void abort() {
        error(SpeechErrors.ABORTED);
    }

    /** The page went away: forget the session, tell nobody. */
    void forget() {
        active = false;
        started = false;
    }

    private void end() {
        int was = id;
        active = false;
        started = false;
        sink.listen(was, "end", null, null, null);
    }
}
