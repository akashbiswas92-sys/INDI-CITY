package com.indicity.game;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

public class UtterancesTest {

    private final List<String> got = new ArrayList<>();
    private final Utterances u = new Utterances((id, ev, error) -> got.add(id + ":" + ev + (error == null ? "" : ":" + error)));

    private void expect(String... events) {
        assertEquals(List.of(events), got);
        got.clear();
    }

    @Test
    public void startThenEnd() {
        String[] ids = u.begin(7, 1);
        assertEquals(1, ids.length);
        assertTrue(u.busy());
        assertEquals(7, u.currentId());
        u.onStart(ids[0]);
        u.onDone(ids[0]);
        expect("7:start", "7:end");
        assertFalse(u.busy());
        // late or repeated callbacks are ignored
        u.onDone(ids[0]);
        u.onStart(ids[0]);
        u.onStopped(ids[0]);
        assertFalse(u.onError(ids[0], "network"));
        expect();
    }

    @Test
    public void aLongLineIsOneStartAndOneEnd() {
        String[] ids = u.begin(3, 3);
        for (String id : ids) {
            u.onStart(id);
            u.onDone(id);
        }
        expect("3:start", "3:end");
    }

    @Test
    public void stopAfterStartIsEnd() {
        String[] ids = u.begin(1, 2);
        u.onStart(ids[0]);
        u.interrupt();
        expect("1:start", "1:end");
        u.onStopped(ids[0]);
        u.onStopped(ids[1]);
        expect();
    }

    @Test
    public void stopBeforeStartIsInterrupted() {
        u.begin(1, 1);
        u.interrupt();
        expect("1:error:interrupted");
        u.interrupt();
        expect();
    }

    @Test
    public void aNewLineEndsTheOneBefore() {
        String[] a = u.begin(1, 1);
        u.onStart(a[0]);
        String[] b = u.begin(2, 1);
        expect("1:start", "1:end");
        u.onStopped(a[0]);                  // the flush of the old line, arriving late
        u.onDone(a[0]);
        expect();
        u.onStart(b[0]);
        u.onDone(b[0]);
        expect("2:start", "2:end");
        // the same page number again gets new engine ids
        String[] c = u.begin(2, 1);
        assertFalse(c[0].equals(b[0]));
        u.onDone(b[0]);
        expect();
    }

    @Test
    public void nothingToSayEndsAtOnce() {
        assertArrayEquals(new String[0], u.begin(5, 0));
        expect("5:end");
        assertFalse(u.busy());
    }

    @Test
    public void anErrorInAnyPieceFailsTheLineOnce() {
        String[] ids = u.begin(9, 3);
        u.onStart(ids[0]);
        u.onDone(ids[0]);
        assertTrue("more pieces are queued", u.onError(ids[1], "network"));
        expect("9:start", "9:error:network");
        u.onStopped(ids[2]);
        u.onDone(ids[2]);
        expect();
        String[] last = u.begin(10, 2);
        assertFalse("the last piece: nothing more to stop", u.onError(last[1], "synthesis-failed"));
        expect("10:error:synthesis-failed");
    }

    @Test
    public void failBeforeTheEngine() {
        u.begin(4, 1);
        u.fail(SpeechErrors.SYNTHESIS_UNAVAILABLE);
        expect("4:error:synthesis-unavailable");
        u.begin(5, 1);
        u.fail(null);
        expect("5:error:synthesis-failed");
        u.fail("x");
        expect();
    }

    @Test
    public void anEngineThatNeverSaysStartStillGivesBoth() {
        String[] ids = u.begin(6, 2);
        u.onDone(ids[0]);
        expect();
        u.onDone(ids[1]);
        expect("6:start", "6:end");
    }

    @Test
    public void theEngineStoppingALineEndsIt() {
        String[] ids = u.begin(8, 1);
        u.onStopped(ids[0]);
        expect("8:error:interrupted");
    }

    @Test
    public void forgetTellsNobody() {
        String[] ids = u.begin(2, 1);
        u.onStart(ids[0]);
        got.clear();
        u.forget();
        u.onDone(ids[0]);
        u.interrupt();
        expect();
    }

    /** Whatever order things come in: every line gets at most one start, then exactly one end or error. */
    @Test
    public void exactlyOneEndPerLineWhateverHappens() {
        Random r = new Random(11);
        List<String[]> lines = new ArrayList<>();
        for (int step = 0; step < 5000; step++) {
            int what = r.nextInt(8);
            if (what == 0 || lines.isEmpty()) {
                lines.add(u.begin(lines.size() + 1, r.nextInt(4)));
            } else {
                String[] ids = lines.get(r.nextInt(lines.size()));
                if (ids.length == 0) {
                    continue;
                }
                String id = ids[r.nextInt(ids.length)];
                switch (what) {
                    case 1: u.onStart(id); break;
                    case 2: u.onDone(id); break;
                    case 3: u.onError(id, "network"); break;
                    case 4: u.onStopped(id); break;
                    case 5: u.interrupt(); break;
                    case 6: u.fail("synthesis-failed"); break;
                    default: u.onDone(ids[ids.length - 1]); break;
                }
            }
        }
        u.interrupt();
        Map<Integer, List<String>> per = new HashMap<>();
        for (String e : got) {
            String[] bits = e.split(":");
            per.computeIfAbsent(Integer.parseInt(bits[0]), k -> new ArrayList<>()).add(bits[1]);
        }
        assertEquals(lines.size(), per.size());
        for (Map.Entry<Integer, List<String>> e : per.entrySet()) {
            List<String> evs = e.getValue();
            String last = evs.get(evs.size() - 1);
            assertTrue(e.getKey() + " " + evs, last.equals("end") || last.equals("error"));
            if (evs.size() == 2) {
                assertEquals(e.getKey() + " " + evs, "start", evs.get(0));
            } else {
                assertEquals(e.getKey() + " " + evs, 1, evs.size());
            }
        }
    }
}
