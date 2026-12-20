package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.ArrayList;
import java.util.List;

public class HearingTest {

    private final List<String> got = new ArrayList<>();
    private final Hearing h = new Hearing((id, ev, text, isFinal, error) -> got.add(id + ":" + ev
            + (text == null ? "" : ":" + text) + (isFinal == null ? "" : ":" + isFinal)
            + (error == null ? "" : ":" + error)));

    private void expect(String... events) {
        assertEquals(List.of(events), got);
        got.clear();
    }

    @Test
    public void wordsThenEnd() {
        h.begin(3, false);
        assertTrue(h.is(3));
        assertFalse(h.is(4));
        h.ready();
        h.ready();
        h.partial("nam");                   // not asked for
        h.results("namaste");
        expect("3:start", "3:result:namaste:true", "3:end");
        assertFalse(h.active());
        h.results("again");
        h.error("network");
        h.stopped();
        expect();
    }

    @Test
    public void wordsSoFarWhenAskedFor() {
        h.begin(1, true);
        h.ready();
        h.partial("");
        h.partial("kaise");
        h.results("kaise ho");
        expect("1:start", "1:result:kaise:false", "1:result:kaise ho:true", "1:end");
    }

    @Test
    public void noWordsIsNoSpeech() {
        h.begin(2, false);
        h.ready();
        h.results("  ");
        expect("2:start", "2:error:no-speech", "2:end");
    }

    @Test
    public void errorsEndTheSession() {
        h.begin(5, false);
        h.error(SpeechErrors.NOT_ALLOWED);
        expect("5:error:not-allowed", "5:end");
        h.begin(6, false);
        h.error(null);
        expect("6:error:aborted", "6:end");
    }

    @Test
    public void aNewSessionAbortsTheOneBefore() {
        h.begin(1, false);
        h.ready();
        h.begin(2, false);
        expect("1:start", "1:error:aborted", "1:end");
        assertTrue(h.is(2));
    }

    @Test
    public void stopBeforeListeningIsJustTheEnd() {
        h.begin(8, false);
        h.stopped();
        expect("8:end");
    }

    @Test
    public void abort() {
        h.begin(4, true);
        h.ready();
        h.abort();
        expect("4:start", "4:error:aborted", "4:end");
        h.abort();
        expect();
    }

    @Test
    public void resultsWithoutReadyStillStartFirst() {
        h.begin(9, false);
        h.results("haan");
        expect("9:start", "9:result:haan:true", "9:end");
    }

    @Test
    public void forgetTellsNobody() {
        h.begin(7, false);
        h.ready();
        got.clear();
        h.forget();
        h.results("x");
        h.abort();
        h.begin(8, false);                  // nothing to abort any more
        expect();
    }
}
