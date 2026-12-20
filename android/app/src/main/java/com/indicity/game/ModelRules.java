package com.indicity.game;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.UnsupportedEncodingException;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.Random;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The model store's decisions that need no phone: which links may be downloaded, where a redirect
 * may lead, what a model is called, whether a file is a model at all, whether there is room, and
 * the plain words the player reads when something goes wrong.
 *
 * Plain Java only: the unit tests run it on any computer.
 */
final class ModelRules {

    /** No model file may be bigger than this. */
    static final long MAX_MODEL_BYTES = 16L * 1024 * 1024 * 1024;

    /** Room that must stay free on the phone after a model is added. */
    static final long RESERVE_BYTES = 300L * 1024 * 1024;

    /** A download may be sent on through at most this many addresses. */
    static final int MAX_REDIRECTS = 8;

    /** The longest request the page may hand the engine (characters of JSON). */
    static final int MAX_REQUEST_CHARS = 1024 * 1024;

    /** News for the page about a download or a copy at most this often (four times a second). */
    static final long PROGRESS_EVERY_MS = 250;

    /** A model's name is cut to this many characters. */
    static final int MAX_NAME_CHARS = 100;

    /** The first four bytes of every GGUF file. */
    private static final byte[] MAGIC = {'G', 'G', 'U', 'F'};

    // ---- what the player reads ----
    static final String WORDS_LINK = "Paste a download link from huggingface.co that ends in .gguf";
    static final String WORDS_ONLY_HF = "Only links from huggingface.co (or hf.co) can be downloaded in the app";
    static final String WORDS_SPLIT = "This model is split into several files. Choose one that is a single .gguf file";
    static final String WORDS_ALREADY = "That model is already here";
    static final String WORDS_NOT_GGUF = "This file is not a GGUF model (it may be damaged, or not a model at all)";
    static final String WORDS_TOO_BIG = "The model is bigger than 16 GB";
    static final String WORDS_SPACE = "Not enough space on this phone for this model";
    static final String WORDS_STOPPED = "The download stopped. Check your internet, then tap Download again to go on";
    static final String WORDS_DAMAGED = "The download was damaged. Tap Download to try again";
    static final String WORDS_SIGN_IN = "Hugging Face wants a sign-in for this model. Choose one that anyone can download";
    static final String WORDS_NOT_FOUND = "Hugging Face does not have this file. Check the link";
    static final String WORDS_HF_BUSY = "Hugging Face is busy. Try again in a minute";
    static final String WORDS_HF_DOWN = "Hugging Face did not answer. Try again later";
    static final String WORDS_HF_REFUSED = "Hugging Face refused the download";
    static final String WORDS_REDIRECT = "The download was sent somewhere unsafe, so it was stopped";
    static final String WORDS_READ = "The file could not be read";
    static final String WORDS_WRITE = "The model could not be saved on this phone";
    static final String WORDS_TIMEOUT = "Android paused the download after a long time. Tap Download again to go on";
    static final String WORDS_COPY_STOPPED = "Copying stopped. Choose the file again";
    static final String WORDS_NO_ENGINE = "The app's model engine does not run on this phone";
    static final String WORDS_NO_MODEL = "No model is chosen yet. Add one first";
    static final String WORDS_MISSING = "The model file is missing. Remove it and add it again";
    static final String WORDS_REQUEST = "The request to the model was broken";
    static final String WORDS_REQUEST_LONG = "The request to the model is too long";
    static final String WORDS_ENGINE = "The model stopped with an error";
    static final String WORDS_MEMORY = "The phone ran short of memory, so your model stopped and let go of its memory. "
            + "Try again in a moment (closing other apps helps)";
    /** The one fixed word the page gets for a second chat while one runs (the design asks for exactly this). */
    static final String WORDS_BUSY = "busy";

    private static final Pattern ID = Pattern.compile("[a-z0-9]{4,32}");
    private static final Pattern SPLIT = Pattern.compile("(?i).*-(\\d{5})-of-(\\d{5})\\.gguf$");
    private static final Pattern BLOB = Pattern.compile("^(/[^?#]+?)/blob/");
    private static final Pattern RANGE = Pattern.compile("^\\s*bytes\\s+(\\d+)-(\\d+)/(\\d+|\\*)\\s*$");

    /** A refusal the player can be told in plain words. */
    static final class Refused extends Exception {
        final String words;

        Refused(String words) {
            super(words);
            this.words = words;
        }
    }

    private ModelRules() {
    }

    // ================================================================ links

    /**
     * The address to download from, made from what the player pasted: https only, the host must be
     * huggingface.co or hf.co (or one of their subdomains), no "name@" and no other port, and the
     * path must end in .gguf. A Hugging Face page link "…/blob/…" becomes the file link
     * "…/resolve/…"; "?…" and "#…" are dropped, as on the website.
     */
    static String downloadUrl(String pasted) throws Refused {
        String s = pasted == null ? "" : pasted.trim();
        if (s.isEmpty() || s.length() > 4096) {
            throw new Refused(WORDS_LINK);
        }
        URI u;
        try {
            u = new URI(s);
        } catch (URISyntaxException e) {
            throw new Refused(WORDS_LINK);
        }
        String scheme = lower(u.getScheme());
        String host = lower(u.getHost());
        if (!"https".equals(scheme) || host == null || host.isEmpty() || u.getRawUserInfo() != null
                || (u.getPort() != -1 && u.getPort() != 443)) {
            throw new Refused("http".equals(scheme) || "https".equals(scheme) ? WORDS_ONLY_HF : WORDS_LINK);
        }
        if (!firstHostAllowed(host)) {
            throw new Refused(WORDS_ONLY_HF);
        }
        String path = u.getRawPath();
        if (path == null || path.isEmpty()) {
            throw new Refused(WORDS_LINK);
        }
        Matcher m = BLOB.matcher(path);
        if (m.find()) {
            path = m.group(1) + "/resolve/" + path.substring(m.end());
        }
        if (!path.toLowerCase(Locale.ROOT).endsWith(".gguf")) {
            throw new Refused(WORDS_LINK);
        }
        String url = "https://" + host + path;
        try {
            new URI(url);       // still a valid address after the changes
        } catch (URISyntaxException e) {
            throw new Refused(WORDS_LINK);
        }
        if (isSplit(nameFromUrl(url))) {
            throw new Refused(WORDS_SPLIT);
        }
        return url;
    }

    /** The first address of a download must be on Hugging Face: huggingface.co, hf.co, or below them. */
    static boolean firstHostAllowed(String host) {
        if (host == null) {
            return false;
        }
        String h = host.toLowerCase(Locale.ROOT);
        if (h.endsWith(".")) {
            h = h.substring(0, h.length() - 1);
        }
        return h.equals("huggingface.co") || h.equals("hf.co")
                || (h.endsWith(".huggingface.co") && h.length() > ".huggingface.co".length())
                || (h.endsWith(".hf.co") && h.length() > ".hf.co".length());
    }

    /** HTTP answers that send the download on to another address. */
    static boolean isRedirect(int code) {
        return code == 301 || code == 302 || code == 303 || code == 307 || code == 308;
    }

    /**
     * The next address of a download after a redirect, or null when it may not be followed. Every
     * hop must be https (the files themselves live on Hugging Face's storage hosts, so later hops
     * may be any https host), with no "name@".
     */
    static String nextHop(String from, String location) {
        return UpdateRules.redirectTarget(from, location);
    }

    // ================================================================ names

    /** The model's name from a download address: its file name, decoded and cleaned. */
    static String nameFromUrl(String url) {
        String path;
        try {
            path = new URI(url).getRawPath();
        } catch (URISyntaxException | NullPointerException e) {
            return cleanName("");
        }
        if (path == null) {
            return cleanName("");
        }
        String last = path.substring(path.lastIndexOf('/') + 1);
        try {
            // a "+" in a path is a plus, not a space
            last = URLDecoder.decode(last.replace("+", "%2B"), "UTF-8");
        } catch (IllegalArgumentException | UnsupportedEncodingException e) {
            // keep it as it is
        }
        return cleanName(last);
    }

    /**
     * A name that is safe to show and to keep: letters and digits of any language (with their
     * vowel signs, as in Hindi), spaces and
     * . _ - + ( ) [ ] , stay; everything else (slashes, quotes, signs that turn text around,
     * control signs) becomes "_". At most {@link #MAX_NAME_CHARS} characters; the ".gguf" ending
     * is kept when the name is cut. An empty name becomes "model.gguf".
     */
    static String cleanName(String raw) {
        StringBuilder b = new StringBuilder();
        String s = raw == null ? "" : raw;
        boolean space = false;
        for (int i = 0; i < s.length(); ) {
            int c = s.codePointAt(i);
            i += Character.charCount(c);
            if (Character.isWhitespace(c) || Character.isSpaceChar(c)) {
                space = b.length() > 0;
                continue;
            }
            if (space) {
                b.append(' ');
                space = false;
            }
            int type = Character.getType(c);
            boolean mark = type == Character.NON_SPACING_MARK || type == Character.COMBINING_SPACING_MARK;
            if (Character.isLetterOrDigit(c) || (mark && b.length() > 0) || ".-_+()[],".indexOf(c) >= 0) {
                b.appendCodePoint(c);
            } else {
                b.append('_');
            }
        }
        String name = b.toString();
        while (name.startsWith(".")) {
            name = name.substring(1);
        }
        if (name.isEmpty()) {
            return "model.gguf";
        }
        if (name.codePointCount(0, name.length()) > MAX_NAME_CHARS) {
            String end = name.toLowerCase(Locale.ROOT).endsWith(".gguf") ? name.substring(name.length() - 5) : "";
            int keep = MAX_NAME_CHARS - end.length();
            name = name.substring(0, name.offsetByCodePoints(0, keep)).trim() + end;
        }
        return name;
    }

    /** True for one part of a model split into several files ("…-00001-of-00003.gguf"). */
    static boolean isSplit(String name) {
        if (name == null) {
            return false;
        }
        Matcher m = SPLIT.matcher(name);
        return m.matches() && !"00001".equals(m.group(2));
    }

    // ================================================================ files and room

    /** True when the first bytes are those of a GGUF file. */
    static boolean ggufMagic(byte[] head, int length) {
        if (head == null || length < MAGIC.length || head.length < MAGIC.length) {
            return false;
        }
        for (int i = 0; i < MAGIC.length; i++) {
            if (head[i] != MAGIC[i]) {
                return false;
            }
        }
        return true;
    }

    /**
     * Is there room for {@code need} more bytes, with {@link #RESERVE_BYTES} still free afterwards?
     * When Android does not say how much is free ({@code free} below 0), the answer is yes: the
     * copy then stops by itself if the phone runs full.
     */
    static boolean enoughRoom(long free, long need) {
        if (free < 0) {
            return true;
        }
        long n = Math.max(0, need);
        return free - n >= RESERVE_BYTES;
    }

    /** The ids of models: lower-case letters and digits, made by {@link #newId}. */
    static boolean validId(String id) {
        return id != null && ID.matcher(id).matches();
    }

    /** A new id, as the website makes them: the time in base 36 and four random characters. */
    static String newId(long now, Random random) {
        StringBuilder b = new StringBuilder(Long.toString(Math.max(0, now), 36));
        for (int i = 0; i < 4; i++) {
            b.append(Character.forDigit(random.nextInt(36), 36));
        }
        return b.toString();
    }

    /**
     * The name (without ending) of the half-done file of a download: the same link always gives
     * the same name, so a download that was cut off goes on where it stopped.
     */
    static String partKey(String url) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(
                    String.valueOf(url).getBytes(StandardCharsets.UTF_8));
            return "dl-" + UpdateRules.hex(d).substring(0, 16);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * A Content-Range answer "bytes 100-199/1000": {start, end, total}, total -1 for "*"; null when
     * it is not one.
     */
    static long[] contentRange(String header) {
        if (header == null) {
            return null;
        }
        Matcher m = RANGE.matcher(header);
        if (!m.matches()) {
            return null;
        }
        try {
            long start = Long.parseLong(m.group(1));
            long end = Long.parseLong(m.group(2));
            long total = "*".equals(m.group(3)) ? -1 : Long.parseLong(m.group(3));
            if (end < start || (total >= 0 && end >= total)) {
                return null;
            }
            return new long[] {start, end, total};
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** A length header as a number, -1 when missing or not a number. */
    static long length(String header) {
        if (header == null) {
            return -1;
        }
        try {
            long n = Long.parseLong(header.trim());
            return n >= 0 ? n : -1;
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    /** An ETag that may be used to resume ("If-Range"): a strong one only, else null. */
    static String strongEtag(String etag) {
        if (etag == null) {
            return null;
        }
        String e = etag.trim();
        return e.length() >= 2 && e.length() <= 200 && e.startsWith("\"") && e.endsWith("\"") ? e : null;
    }

    /** The player's words for an HTTP answer that is not the file. */
    static String httpWords(int code) {
        if (code == 401 || code == 403) {
            return WORDS_SIGN_IN;
        }
        if (code == 404 || code == 410) {
            return WORDS_NOT_FOUND;
        }
        if (code == 429) {
            return WORDS_HF_BUSY;
        }
        if (code >= 500) {
            return WORDS_HF_DOWN;
        }
        return WORDS_HF_REFUSED;
    }

    // ================================================================ requests to the engine

    /**
     * Why a request from the page cannot go to the engine, or null when it can: at most
     * {@link #MAX_REQUEST_CHARS}, a JSON object with a list of messages that is not empty.
     */
    static String requestProblem(String json) {
        if (json == null || json.isEmpty()) {
            return WORDS_REQUEST;
        }
        if (json.length() > MAX_REQUEST_CHARS) {
            return WORDS_REQUEST_LONG;
        }
        try {
            JSONObject o = new JSONObject(json);
            JSONArray messages = o.optJSONArray("messages");
            return messages == null || messages.length() == 0 ? WORDS_REQUEST : null;
        } catch (JSONException e) {
            return WORDS_REQUEST;
        }
    }

    /** Words from the engine for the page: what it said, or plain words when it said nothing. */
    static String engineWords(String message) {
        if (message == null || message.trim().isEmpty()) {
            return WORDS_ENGINE;
        }
        String m = message.trim();
        return m.length() > 300 ? m.substring(0, 300) : m;
    }

    private static String lower(String s) {
        return s == null ? null : s.toLowerCase(Locale.ROOT);
    }
}
