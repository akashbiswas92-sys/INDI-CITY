package com.indicity.game;

/**
 * 🧩 How much memory the model may hold, and when to let it go before Android closes the game's
 * page. Plain Java, unit tested; {@link MemoryWatch} reads the phone and acts.
 *
 * Why: on a phone the game's page (a big WebGL city) and the model share the phone's memory.
 * Android 14 and newer no longer warn an app in the foreground before memory runs out
 * (onTrimMemory RUNNING_* is not sent any more): its low-memory killer simply closes the page's
 * process. So the app looks itself, every few seconds, and frees the model first: it loads again
 * from its file (mmap, a few seconds) for the next answer.
 */
final class MemoryRules {

    static final long MB = 1024L * 1024;

    /**
     * The context a model starts with (tokens). A talk of the game is about 2,800 tokens and its
     * answer about 200 (at most 700): that fits.
     */
    static final int N_CTX = 4096;
    /**
     * The biggest context: a longer conversation makes it grow once, up to this (the game's own
     * size, CTX in src/own-model.js; its prompts are at most about 4,500 tokens).
     */
    static final int MAX_CTX = 6144;

    /** Free the model when the phone's free memory is below Android's low mark plus this... */
    static final long FREE_MARGIN = 400 * MB;
    /** ...or 1/20 of the phone's memory, whichever is more. */
    static final int FREE_MARGIN_PART = 20;
    /** Even while an answer is written (it is then stopped) below the low mark plus this... */
    static final long CRITICAL_MARGIN = 150 * MB;
    /** ...or 1/50 of the phone's memory, whichever is more. */
    static final int CRITICAL_MARGIN_PART = 50;

    /** Two frees within this time: the player is told once that the phone is short of memory. */
    static final long REPEAT_WINDOW_MS = 10 * 60_000L;

    private MemoryRules() {
    }

    /**
     * The most the model's conversation memory (KV cache, at {@link #MAX_CTX}) may take, in MB,
     * for a phone with {@code totalMem} bytes of memory (ActivityManager.MemoryInfo.totalMem,
     * which is a little less than the number on the box). The engine picks the fastest kind that
     * fits (engine.cpp choose_kv). For Qwen3-1.7B at 6144 tokens: f16 672 MB, q8_0 K + f16 V
     * 515 MB, q8_0 357 MB.
     * - 12 GB phones and up: 1024 (f16, the fastest);
     * - 8 GB phones: 560 (q8_0 K + f16 V);
     * - 6 GB phones: 384 (q8_0);
     * - less: 256. Unknown: as an 8 GB phone.
     */
    static int kvBudgetMb(long totalMem) {
        if (totalMem <= 0) {
            return 560;
        }
        long gib10 = totalMem * 10 / (1024 * MB);    // tenths of a GiB
        if (gib10 >= 105) {
            return 1024;
        }
        if (gib10 >= 65) {
            return 560;
        }
        if (gib10 >= 45) {
            return 384;
        }
        return 256;
    }

    /** What the watchdog does with the model. */
    enum Action {
        /** Nothing: memory is fine, or there is no model. */
        NONE,
        /** Let the model go now (no answer is being written). */
        FREE,
        /** Memory is about to run out while an answer is written: stop it (with an error) and let go. */
        STOP_AND_FREE
    }

    /** Android's low mark plus the margin to free the model at. */
    static long freeBelow(long threshold, long totalMem) {
        return Math.max(0, threshold) + Math.max(FREE_MARGIN, Math.max(0, totalMem) / FREE_MARGIN_PART);
    }

    /** Android's low mark plus the margin at which even an answer is stopped. */
    static long criticalBelow(long threshold, long totalMem) {
        return Math.max(0, threshold) + Math.max(CRITICAL_MARGIN, Math.max(0, totalMem) / CRITICAL_MARGIN_PART);
    }

    /**
     * @param avail     ActivityManager.MemoryInfo.availMem (bytes; less than 0: unknown)
     * @param threshold MemoryInfo.threshold: below it Android is "low on memory"
     * @param low       MemoryInfo.lowMemory
     * @param totalMem  MemoryInfo.totalMem
     * @param held      the model is loaded or being loaded
     * @param answering an answer is being written
     */
    static Action decide(long avail, long threshold, boolean low, long totalMem, boolean held, boolean answering) {
        if (!held || (avail < 0 && !low)) {
            return Action.NONE;
        }
        boolean critical = low || avail < criticalBelow(threshold, totalMem);
        boolean shortOf = critical || avail < freeBelow(threshold, totalMem);
        if (!shortOf) {
            return Action.NONE;
        }
        if (answering) {
            return critical ? Action.STOP_AND_FREE : Action.NONE;
        }
        return Action.FREE;
    }

    /**
     * The model was let go for memory at these times: is this the second time within
     * {@link #REPEAT_WINDOW_MS}, so the player should hear it (once)? Not thread-safe: one
     * watchdog uses it.
     */
    static final class Repeats {
        private long last = Long.MIN_VALUE;
        private boolean told;
        private int count;

        /** Notes a free at {@code now} (ms). @return true the first time two came within the window */
        boolean freed(long now) {
            count++;
            boolean again = last != Long.MIN_VALUE && now - last <= REPEAT_WINDOW_MS;
            last = now;
            if (again && !told) {
                told = true;
                return true;
            }
            return false;
        }

        int count() {
            return count;
        }
    }

    /** Whole MB, rounded; -1 stays -1 (unknown). */
    static long mb(long bytes) {
        return bytes < 0 ? -1 : (bytes + MB / 2) / MB;
    }

    /**
     * A value in kB from /proc/…/status or /proc/meminfo text ("VmRSS:\t  123456 kB"), in bytes;
     * -1 when the line is not there.
     */
    static long procKb(String text, String key) {
        if (text == null || key == null) {
            return -1;
        }
        int at = 0;
        while (true) {
            at = text.indexOf(key, at);
            if (at < 0) {
                return -1;
            }
            if (at == 0 || text.charAt(at - 1) == '\n') {
                break;
            }
            at += key.length();
        }
        int i = at + key.length();
        if (i >= text.length() || text.charAt(i) != ':') {
            return procKb(text.substring(i), key);
        }
        i++;
        while (i < text.length() && (text.charAt(i) == ' ' || text.charAt(i) == '\t')) {
            i++;
        }
        long v = 0;
        int digits = 0;
        while (i < text.length() && Character.isDigit(text.charAt(i)) && digits < 18) {
            v = v * 10 + (text.charAt(i) - '0');
            i++;
            digits++;
        }
        return digits == 0 ? -1 : v * 1024;
    }
}
