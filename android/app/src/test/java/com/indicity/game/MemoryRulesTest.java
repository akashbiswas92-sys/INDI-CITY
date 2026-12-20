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
        assertEquals(300 * MB + 400 * MB, MemoryRules.freeBelow(300 * MB, GB6));
        assertEquals(300 * MB + 560 * MB, MemoryRules.freeBelow(300 * MB, 11_200 * MB));
        assertEquals(300 * MB + 150 * MB, MemoryRules.criticalBelow(300 * MB, GB6));
        assertEquals(300 * MB + 224 * MB, MemoryRules.criticalBelow(300 * MB, 11_200 * MB));
        assertEquals("an unknown low mark counts as 0", 400 * MB, MemoryRules.freeBelow(-1, -1));
    }

    @Test
    public void theWatchdogsDecision() {
        long low = 250 * MB;   // Android's low mark (MemoryInfo.threshold)
        // plenty free: nothing
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(2000 * MB, low, false, GB8, true, false));
        // no model: nothing, whatever the memory
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(100 * MB, low, true, GB8, false, false));
        // short (below low + 400): let go when it is not answering...
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(600 * MB, low, false, GB8, true, false));
        // ...but an answer being written is finished
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(600 * MB, low, false, GB8, true, true));
        // critical (below low + 150): even the answer is stopped
        assertEquals(MemoryRules.Action.STOP_AND_FREE, MemoryRules.decide(350 * MB, low, false, GB8, true, true));
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(350 * MB, low, false, GB8, true, false));
        // Android itself says it is low
        assertEquals(MemoryRules.Action.STOP_AND_FREE, MemoryRules.decide(3000 * MB, low, true, GB8, true, true));
        // an unknown reading changes nothing
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(-1, low, false, GB8, true, false));
        // just above the line
        assertEquals(MemoryRules.Action.NONE, MemoryRules.decide(low + 401 * MB, low, false, GB8, true, false));
        assertEquals(MemoryRules.Action.FREE, MemoryRules.decide(low + 399 * MB, low, false, GB8, true, false));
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
