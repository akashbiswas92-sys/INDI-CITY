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

    /**
     * Free the model when the phone's free memory is below Android's low mark plus this...
     * (1.0.10 had 400 MB: too late. A Galaxy S23 Ultra closed the game's page with 1.29 GB free and
     * a low mark of 564 MB: its low-memory killer acts on memory pressure, the phone swapping
     * hard, well before "free" reaches the low mark.)
     */
    static final long FREE_MARGIN = 1024 * MB;
    /** ...or 1/12 of the phone's memory, whichever is more. */
    static final int FREE_MARGIN_PART = 12;
    /** Even while an answer is written (it is then stopped) below the low mark plus this... */
    static final long CRITICAL_MARGIN = 512 * MB;
    /** ...or 1/20 of the phone's memory, whichever is more. */
    static final int CRITICAL_MARGIN_PART = 20;

    /**
     * The most the app as a whole (its PSS: the game's page and its 3D, which a WebView draws in
     * the app's own process, plus the model) may hold, in percent of the phone's memory. The S23
     * Ultra's page was closed at 6.5 GB of 10.8 GB (60 %).
     */
    static final int PSS_BUDGET_PERCENT = 55;
    /** The app's PSS above its budget by this many percent of it: even an answer is stopped. */
    static final int PSS_CRITICAL_OVER = 10;

    /** Room the model's load needs besides its weights, cache and working buffers. */
    static final long LOAD_MARGIN = 384 * MB;
    /**
     * The share of the model's file that becomes the app's own memory (percent): the engine copies
     * most weights into a faster layout ("repack"); on the S23 Ultra the native heap grew by 1.3 GB
     * while a 1.1 GB model loaded, before its cache was made.
     */
    static final int FILE_SHARE_PERCENT = 75;
    /** Guesses until a model was loaded once: its cache (q8_0 K + f16 V at 4096, 1.7B) and working buffers. */
    static final int GUESS_KV_MB = 350;
    static final int GUESS_WORK_MB = 170;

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

    /**
     * The cache budget with the app's own memory in mind: the fastest cache (f16) only on a phone
     * with 12 GB and up AND while the app holds little (PSS at most a quarter of the phone's
     * memory); else at most q8_0 K + f16 V (343 MB at 4096 for Qwen3-1.7B, 515 MB at 6144), which
     * is hardly slower. The game's 3D alone can hold several GB, and that memory is the app's.
     *
     * @param pss the app's PSS in bytes (less than 0: unknown, counted as a lot)
     */
    static int kvBudgetMb(long totalMem, long pss) {
        int b = kvBudgetMb(totalMem);
        if (b > 560 && (pss < 0 || totalMem <= 0 || pss > totalMem / 4)) {
            return 560;
        }
        return b;
    }

    /** The app's PSS budget in bytes ({@link #PSS_BUDGET_PERCENT} of the phone), -1 when the phone's memory is unknown. */
    static long pssBudget(long totalMem) {
        return totalMem > 0 ? totalMem / 100 * PSS_BUDGET_PERCENT : -1;
    }

    /** About how much the game's page and its 3D hold: the app's PSS without its native heap (the model's own memory is there). */
    static long game3d(long pss, long nativeHeap) {
        if (pss < 0) {
            return -1;
        }
        return Math.max(0, pss - Math.max(0, nativeHeap));
    }

    /** What loading a model of {@code fileBytes} needs free (bytes): most of its file (its weights), its cache, working buffers and a margin. */
    static long loadNeed(long fileBytes, int kvMb, int workMb) {
        long kv = (kvMb > 0 ? kvMb : GUESS_KV_MB) * MB;
        long work = (workMb > 0 ? workMb : GUESS_WORK_MB) * MB;
        long file = Math.min(Math.max(0, fileBytes), 16384 * MB) / 100 * FILE_SHARE_PERCENT;
        return kv + work + file + LOAD_MARGIN;
    }

    /** "1.2 GB" / "800 MB". */
    static String sizeWords(long bytes) {
        long mb = mb(bytes);
        if (mb >= 1000) {
            return String.format(java.util.Locale.ROOT, "%.1f GB", mb / 1024.0);
        }
        return mb + " MB";
    }

    /**
     * Why the model must not be loaded now, in the player's words, or null when it may. It may when
     * (1) the phone's free memory above Android's low mark covers {@link #loadNeed}, and (2) the
     * app's PSS plus what the model adds stays within {@link #pssBudget}. Unknown readings do not
     * refuse.
     *
     * @param avail     MemoryInfo.availMem (bytes, less than 0: unknown)
     * @param threshold MemoryInfo.threshold
     * @param pss       the app's PSS (bytes, less than 0: unknown)
     * @param nativeHeap the app's native heap (bytes)
     */
    static String loadRefusal(long avail, long threshold, long totalMem, long pss, long nativeHeap,
                              long fileBytes, int kvMb, int workMb) {
        long need = loadNeed(fileBytes, kvMb, workMb);
        boolean noRoom = avail >= 0 && avail - Math.max(0, threshold) < need;
        long budget = pssBudget(totalMem);
        long adds = need - LOAD_MARGIN;
        boolean overBudget = pss >= 0 && budget > 0 && pss + adds > budget;
        if (!noRoom && !overBudget) {
            return null;
        }
        long g = game3d(pss, nativeHeap);
        return "Not enough free memory for your model right now"
                + (g > 0 ? ": the game's 3D is using about " + sizeWords(g) : "")
                + " (the phone has " + sizeWords(Math.max(0, avail)) + " free, the model needs about " + sizeWords(need)
                + "). Close a studio or remove some loaded characters, turn on 📱 Memory saver, or use a smaller model or Gemini";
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
        return decide(avail, threshold, low, totalMem, held, answering, -1);
    }

    /**
     * As {@link #decide(long, long, boolean, long, boolean, boolean)}, and also by the app's own
     * memory: its PSS above {@link #pssBudget} frees the model, and above it by
     * {@link #PSS_CRITICAL_OVER} percent stops even an answer.
     *
     * @param pss the app's PSS (bytes; less than 0: unknown)
     */
    static Action decide(long avail, long threshold, boolean low, long totalMem, boolean held, boolean answering, long pss) {
        if (!held) {
            return Action.NONE;
        }
        long budget = pssBudget(totalMem);
        boolean pssOver = pss >= 0 && budget > 0 && pss > budget;
        boolean pssCritical = pssOver && pss > budget + budget / 100 * PSS_CRITICAL_OVER;
        if (avail < 0 && !low && !pssOver) {
            return Action.NONE;
        }
        boolean critical = low || (avail >= 0 && avail < criticalBelow(threshold, totalMem)) || pssCritical;
        boolean shortOf = critical || pssOver || (avail >= 0 && avail < freeBelow(threshold, totalMem));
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
