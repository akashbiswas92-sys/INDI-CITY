package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** How much the model may hold, and when the watchdog lets it go. */
public class MemoryRulesTest {

    private static final long MB = MemoryRules.MB;
    private static final long GB8 = 7_400 * MB;      // what an 8 GB phone reports (totalMem)
    private static final long GB12 = 11_200 * MB;
    private static final long GB6 = 5_500 * MB;

    /** The cache of Qwen3-1.7B (28 layers, 8 KV heads of 128) at the biggest context, as engine.cpp kv_bytes. */
    private static long qwen17(boolean kq8, boolean vq8) {
        long k = kq8 ? 1024 / 32 * 34 : 1024 * 2;
        long v = vq8 ? 1024 / 32 * 34 : 1024 * 2;
        return 28L * MemoryRules.MAX_CTX * (k + v);
    }

    @Test
    public void theBudgetPicksTheCacheForEachPhone() {
        assertEquals(1024, MemoryRules.kvBudgetMb(GB12));
        assertEquals(560, MemoryRules.kvBudgetMb(GB8));
        assertEquals(384, MemoryRules.kvBudgetMb(GB6));
        assertEquals(256, MemoryRules.kvBudgetMb(3_700 * MB));
        assertEquals("unknown: as an 8 GB phone", 560, MemoryRules.kvBudgetMb(-1));
        // what that means for Qwen3-1.7B: 12 GB f16 (fastest), 8 GB q8_0 K + f16 V, 6 GB q8_0
        assertEquals(672, qwen17(false, false) / MB);
        assertTrue(qwen17(false, false) <= MemoryRules.kvBudgetMb(GB12) * MB);
        assertTrue(qwen17(false, false) > MemoryRules.kvBudgetMb(GB8) * MB);
        assertTrue(qwen17(true, false) <= MemoryRules.kvBudgetMb(GB8) * MB);
        assertTrue(qwen17(true, false) > MemoryRules.kvBudgetMb(GB6) * MB);
        assertTrue(qwen17(true, true) <= MemoryRules.kvBudgetMb(GB6) * MB);
    }

    @Test
    public void theContextStartsSmallAndCanGrowToTheGamesSize() {
        assertEquals(4096, MemoryRules.N_CTX);
        assertEquals(6144, MemoryRules.MAX_CTX);
        // the measured talk: 2,769 prompt tokens and its answer (max 700) fit the start
        assertTrue(2769 + 700 <= MemoryRules.N_CTX);
    }

    @Test
    public void marginsGrowWithThePhone() {
        assertEquals(300 * MB + 1024 * MB, MemoryRules.freeBelow(300 * MB, GB6));
        assertEquals(300 * MB + 1024 * MB, MemoryRules.freeBelow(300 * MB, GB12));
        assertEquals(300 * MB + 1365 * MB, MemoryRules.freeBelow(300 * MB, 16_380 * MB));
        assertEquals(300 * MB + 512 * MB, MemoryRules.criticalBelow(300 * MB, GB6));
        assertEquals(300 * MB + 560 * MB, MemoryRules.criticalBelow(300 * MB, GB12));
        assertEquals("an unknown low mark counts as 0", 1024 * MB, MemoryRules.freeBelow(-1, -1));
    }

    @Test
    public void theWatchdogsDecision() {
        long low = 250 * MB;   // Android's low mark (MemoryInfo.threshold)
        // plenty free: nothing
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(2000 * MB, low, false, GB8, true, false));
        // no model: nothing, whatever the memory
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(100 * MB, low, true, GB8, false, false));
        // short (below low + 1 GB): let go when it is not answering...
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(1100 * MB, low, false, GB8, true, false));
        // ...but an answer being written is finished
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(1100 * MB, low, false, GB8, true, true));
        // critical (below low + 512 MB): even the answer is stopped
        assertEquals(MemoryRules.Action.STOP_AND_FREE, MemoryRules.decide(700 * MB, low, false, GB8, true, true));
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(700 * MB, low, false, GB8, true, false));
        // Android itself says it is low
        assertEquals(MemoryRules.Action.STOP_AND_FREE, MemoryRules.decide(3000 * MB, low, true, GB8, true, true));
        // an unknown reading changes nothing
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(-1, low, false, GB8, true, false));
        // just above the line
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(low + 1025 * MB, low, false, GB8, true, false));
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(low + 1023 * MB, low, false, GB8, true, false));
    }

    /** The S23 Ultra of the error log: 10.8 GB, Android's low mark 564 MB, the page closed at 1288 MB free. */
    private static final long S23 = 11_059 * MB;
    private static final long S23_LOW = 564 * MB;

    @Test
    public void theWatchdogLetsGoBeforeThePhoneOfTheLogClosedThePage() {
        // 1.0.10 freed below 564 + 553 = 1117 MB: too late, the page went at 1288 MB free
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(1288 * MB, S23_LOW, false, S23, true, false));
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(1518 * MB, S23_LOW, false, S23, true, false));
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(1826 * MB, S23_LOW, false, S23, true, false));
        // and by the app's own memory: its PSS over 55 % of the phone frees the model even with room free
        assertEquals(6082 * MB, MemoryRules.pssBudget(S23), MB);
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(3000 * MB, S23_LOW, false, S23, true, false, 4219 * MB));
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(3000 * MB, S23_LOW, false, S23, true, false, 6471 * MB));
        assertEquals("over the budget: an answer is finished first", MemoryRules.Action.NONE,
                MemoryRules.decide(3000 * MB, S23_LOW, false, S23, true, true, 6471 * MB));
        assertEquals("10 % over: even the answer is stopped", MemoryRules.Action.STOP_AND_FREE,
                MemoryRules.decide(3000 * MB, S23_LOW, false, S23, true, true, 6800 * MB));
        assertEquals("PSS alone, free memory unknown", MemoryRules.Action.FREE,
                MemoryRules.decide(-1, S23_LOW, false, S23, true, false, 6471 * MB));
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(3000 * MB, S23_LOW, false, -1, true, false, 9000 * MB));
    }

    @Test
    public void theModelIsNotLoadedWithoutRoom() {
        long file = 1_100 * MB;          // Qwen3-1.7B Q4_K_M
        // what it needs: 3/4 of its file (repacked weights), cache, working buffers and a margin
        assertEquals((825 + 448 + 166 + 384) * MB, MemoryRules.loadNeed(file, 448, 166));
        assertEquals("before the first load: guessed sizes", (825 + 350 + 170 + 384) * MB, MemoryRules.loadNeed(file, 0, 0));
        // the log: 1149 MB free, the app at 5653 MB: refused, and the words say why
        String no = MemoryRules.loadRefusal(1149 * MB, S23_LOW, S23, 5653 * MB, 89 * MB, file, 448, 166);
        assertTrue(no, no != null && no.startsWith("Not enough free memory for your model right now"));
        assertTrue(no, no.contains("the game's 3D is using about 5.4 GB"));
        assertTrue(no, no.contains("smaller model or Gemini"));
        // room free but the app too big: refused
        assertTrue(MemoryRules.loadRefusal(4000 * MB, S23_LOW, S23, 5000 * MB, 89 * MB, file, 448, 166) != null);
        // the start of the session (3.6 GB app, 2.4 GB free): loads
        assertEquals(null, MemoryRules.loadRefusal(2440 * MB, S23_LOW, S23, 3600 * MB, 89 * MB, file, 448, 166));
        // an 8 GB phone with a smaller game: loads
        assertEquals(null, MemoryRules.loadRefusal(2600 * MB, 400 * MB, GB8, 2200 * MB, 60 * MB, file, 0, 0));
        // nothing known: never refused
        assertEquals(null, MemoryRules.loadRefusal(-1, -1, -1, -1, -1, file, 0, 0));
        assertEquals("1.2 GB", MemoryRules.sizeWords(1229 * MB));
        assertEquals("800 MB", MemoryRules.sizeWords(800 * MB));
        assertEquals(5_564 * MB, MemoryRules.game3d(5_653 * MB, 89 * MB));
        assertEquals(-1, MemoryRules.game3d(-1, 89 * MB));
    }

    @Test
    public void theFastCacheOnlyWhenTheAppIsSmall() {
        // the log's phone picked f16 (448 MB at 4096); with the game's 3D in the app's PSS: q8_0 K + f16 V
        assertEquals(560, MemoryRules.kvBudgetMb(S23, 4219 * MB));
        assertEquals(1024, MemoryRules.kvBudgetMb(S23, 2000 * MB));
        assertEquals("unknown PSS: careful", 560, MemoryRules.kvBudgetMb(S23, -1));
        assertEquals("smaller phones as before", 560, MemoryRules.kvBudgetMb(GB8, 100 * MB));
        assertEquals(384, MemoryRules.kvBudgetMb(GB6, 100 * MB));
    }

    @Test
    public void thePlayerIsToldOnceWhenItHappensTwiceIn10Minutes() {
        MemoryRules.Repeats r = new MemoryRules.Repeats();
        assertFalse(r.freed(0));
        assertFalse("11 minutes later: not again", r.freed(11 * 60_000L));
        assertTrue("9 minutes after that: told", r.freed(20 * 60_000L));
        assertFalse("told once only", r.freed(21 * 60_000L));
        assertEquals(4, r.count());
    }

    @Test
    public void procNumbers() {
        String status = "Name:\tcom.indicity.game\nVmPeak:\t 9999 kB\nVmRSS:\t  123456 kB\nRssAnon:\t   1000 kB\nRssFile:\t  2000 kB\n";
        assertEquals(123456L * 1024, MemoryRules.procKb(status, "VmRSS"));
        assertEquals(1000L * 1024, MemoryRules.procKb(status, "RssAnon"));
        assertEquals(2000L * 1024, MemoryRules.procKb(status, "RssFile"));
        assertEquals(-1, MemoryRules.procKb(status, "RssShmem"));
        assertEquals(-1, MemoryRules.procKb(status, "Rss"));        // only a whole key
        assertEquals(-1, MemoryRules.procKb(null, "VmRSS"));
        assertEquals(-1, MemoryRules.procKb("VmRSS:\tlots\n", "VmRSS"));
        assertEquals(5L * 1024 * 1024, MemoryRules.procKb("MemTotal:  5120 kB\nMemAvailable: 9 kB", "MemTotal"));
        assertEquals(2, MemoryRules.mb(2 * MB));
        assertEquals(-1, MemoryRules.mb(-1));
    }
}
