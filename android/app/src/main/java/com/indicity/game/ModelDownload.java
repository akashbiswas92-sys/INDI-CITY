package com.indicity.game;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.Closeable;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Downloads one model file from Hugging Face into a half-done file ("dl-….part"), and copies a
 * file the player picked. Plain Java (java.net and java.io): the unit tests run it on any computer.
 *
 * - The first address must pass {@link ModelRules#downloadUrl}; redirects are followed by hand,
 *   every hop https ({@link ModelRules#nextHop}), at most {@link ModelRules#MAX_REDIRECTS}.
 * - No cookies, no sign-in, no token is ever sent: only User-Agent, Accept-Encoding and, to go
 *   on, Range (and If-Range with the file's ETag, so a changed file is not glued to an old part).
 * - A download that was cut off goes on from the half-done file. A small side file
 *   ("dl-….json") remembers the link, the length and the ETag.
 * - The first four bytes must be "GGUF"; never more than {@link ModelRules#MAX_MODEL_BYTES};
 *   {@link ModelRules#RESERVE_BYTES} must stay free on the phone.
 *
 * {@link #cancel()} may be called from any thread: it stops the copy at its next block and closes
 * the connection, so a read that waits for the network ends at once.
 */
final class ModelDownload {

    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;
    private static final int BLOCK = 256 * 1024;
    /** When the length is not known, the room left is asked again after this many bytes. */
    private static final long ROOM_EVERY = 64L * 1024 * 1024;

    /** An HTTP answer, as the download needs it. */
    interface Response extends Closeable {
        int code() throws IOException;

        /** A header of the answer, null when missing. */
        String header(String name);

        InputStream body() throws IOException;
    }

    /** Makes one request (no redirects are followed by it). */
    interface Opener {
        Response open(String url, Map<String, String> headers) throws IOException;
    }

    /** How many bytes may still be written, below 0 when the phone does not say. */
    interface Room {
        long free();
    }

    /** Progress: {@code total} is -1 while the length is not known. Called on the copying thread. */
    interface Progress {
        void at(long done, long total);
    }

    /** A refusal with the player's words; the half-done file is of no use any more. */
    static final class Stop extends Exception {
        final String words;

        Stop(String words) {
            super(words);
            this.words = words;
        }
    }

    private final AtomicBoolean cancelled = new AtomicBoolean();
    private volatile Closeable current;
    private volatile boolean keepPart;

    /** Stops the download or copy (any thread). */
    void cancel() {
        cancelled.set(true);
        Closeable c = current;
        if (c != null) {
            try {
                c.close();
            } catch (IOException | RuntimeException ignored) {
                // it is being given up anyway
            }
        }
    }

    /** Stops it like {@link #cancel()}, but the half-done file is kept to go on from later. */
    void interrupt() {
        keepPart = true;
        cancel();
    }

    /** True after {@link #interrupt()}: the half-done file stays. */
    boolean keepsPart() {
        return keepPart;
    }

    boolean isCancelled() {
        return cancelled.get();
    }

    // ================================================================ download

    /**
     * Downloads {@code url} into {@code part}, going on from what is in it when {@code meta} says
     * it is the same link.
     *
     * @return the length of the finished file
     * @throws Stop when it must not go on (the player's words; the caller deletes the part)
     * @throws IOException when the network or the disk failed (the part is kept for a new try)
     */
    long download(String url, File part, File meta, Opener opener, Room room, Progress progress)
            throws IOException, Stop {
        String first;
        try {
            first = ModelRules.downloadUrl(url);
        } catch (ModelRules.Refused e) {
            throw new Stop(e.words);
        }
        if (!first.equals(url)) {
            throw new Stop(ModelRules.WORDS_LINK);
        }
        Meta kept = Meta.read(meta);
        long offset = 0;
        if (kept != null && url.equals(kept.url) && part.isFile()) {
            offset = part.length();
            if (offset < 4 || !headIsGguf(part) || (kept.total > 0 && offset > kept.total)) {
                offset = 0;
            }
        }
        for (int round = 0; ; round++) {
            if (offset == 0) {
                deleteFile(part);
            }
            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("User-Agent", "IndiCityApp");
            headers.put("Accept-Encoding", "identity");     // the length must be the file's
            if (offset > 0) {
                headers.put("Range", "bytes=" + offset + "-");
                if (kept != null && kept.etag != null) {
                    headers.put("If-Range", kept.etag);
                }
            }
            Response r;
            try {
                r = follow(url, opener, headers);
            } catch (IOException e) {
                if (cancelled.get()) {
                    throw new InterruptedIOException("cancelled");
                }
                throw e;
            }
            current = r;
            try {
                if (cancelled.get()) {
                    throw new InterruptedIOException("cancelled");
                }
                int code = r.code();
                long total;
                if (code == 200) {
                    offset = 0;                             // the whole file (the server did not resume)
                    deleteFile(part);
                    total = ModelRules.length(r.header("Content-Length"));
                } else if (code == 206 && offset > 0) {
                    long[] range = ModelRules.contentRange(r.header("Content-Range"));
                    if (range == null || range[0] != offset || (kept != null && kept.total > 0
                            && range[2] >= 0 && range[2] != kept.total)) {
                        if (round > 0) {
                            throw new Stop(ModelRules.WORDS_DAMAGED);
                        }
                        offset = 0;                         // not the part we asked for: start again
                        continue;
                    }
                    total = range[2];
                } else if (code == 416 && offset > 0) {
                    if (kept != null && kept.total == offset) {
                        return offset;                      // it was already all there
                    }
                    if (round > 0) {
                        throw new Stop(ModelRules.WORDS_DAMAGED);
                    }
                    offset = 0;
                    continue;
                } else {
                    throw new Stop(ModelRules.httpWords(code));
                }
                if (total > ModelRules.MAX_MODEL_BYTES) {
                    throw new Stop(ModelRules.WORDS_TOO_BIG);
                }
                if (!ModelRules.enoughRoom(room.free(), total > 0 ? total - offset : 0)) {
                    throw new Stop(ModelRules.WORDS_SPACE);
                }
                String etag = ModelRules.strongEtag(r.header("ETag"));
                Meta.write(meta, url, total, etag);
                kept = new Meta(url, total, etag);
                long done = copy(r.body(), part, offset, total, room, progress);
                if (total > 0 && done != total) {
                    throw new IOException("the download ended early");   // the part is kept: go on later
                }
                return done;
            } finally {
                current = null;
                closeQuietly(r);
            }
        }
    }

    /**
     * Opens {@code url}, following redirects by hand: every hop is checked before it is asked.
     */
    private Response follow(String url, Opener opener, Map<String, String> headers) throws IOException, Stop {
        String at = url;
        for (int hop = 0; hop <= ModelRules.MAX_REDIRECTS; hop++) {
            if (cancelled.get()) {
                throw new InterruptedIOException("cancelled");
            }
            Response r = opener.open(at, headers);
            current = r;
            int code;
            try {
                code = r.code();
            } catch (IOException e) {
                closeQuietly(r);
                throw e;
            }
            if (!ModelRules.isRedirect(code)) {
                return r;
            }
            String next = ModelRules.nextHop(at, r.header("Location"));
            closeQuietly(r);
            current = null;
            if (next == null) {
                throw new Stop(ModelRules.WORDS_REDIRECT);
            }
            at = next;
        }
        throw new Stop(ModelRules.WORDS_REDIRECT);
    }

    // ================================================================ copy (download and import)

    /**
     * Copies {@code in} to the end of {@code part} (which holds {@code offset} bytes already),
     * checking the GGUF magic in the first bytes, the size cap and the room.
     *
     * @param total the whole file's length, -1 when not known
     * @return the length of the part afterwards
     */
    long copy(InputStream in, File part, long offset, long total, Room room, Progress progress)
            throws IOException, Stop {
        byte[] buf = new byte[BLOCK];
        byte[] head = new byte[4];
        int headLength = offset >= 4 ? 4 : 0;
        if (offset > 0 && offset < 4) {
            throw new IOException("a half-done file without its start");
        }
        long done = offset;
        long roomAt = done;
        File dir = part.getParentFile();
        if (dir != null && !dir.isDirectory() && !dir.mkdirs()) {
            throw new Stop(ModelRules.WORDS_WRITE);
        }
        try (InputStream src = in; FileOutputStream out = new FileOutputStream(part, offset > 0)) {
            int n;
            while ((n = read(src, buf)) > 0) {
                if (cancelled.get()) {
                    throw new InterruptedIOException("cancelled");
                }
                if (headLength < 4) {
                    int take = Math.min(4 - headLength, n);
                    System.arraycopy(buf, 0, head, headLength, take);
                    headLength += take;
                    if (headLength == 4 && !ModelRules.ggufMagic(head, 4)) {
                        throw new Stop(ModelRules.WORDS_NOT_GGUF);
                    }
                }
                done += n;
                if (done > ModelRules.MAX_MODEL_BYTES) {
                    throw new Stop(ModelRules.WORDS_TOO_BIG);
                }
                if (total > 0 && done > total) {
                    throw new Stop(ModelRules.WORDS_DAMAGED);
                }
                if (total <= 0 && done - roomAt >= ROOM_EVERY) {
                    roomAt = done;
                    if (!ModelRules.enoughRoom(room.free(), 0)) {
                        throw new Stop(ModelRules.WORDS_SPACE);
                    }
                }
                try {
                    out.write(buf, 0, n);
                } catch (IOException e) {
                    if (noSpace(e)) {
                        throw new Stop(ModelRules.WORDS_SPACE);
                    }
                    throw e;
                }
                progress.at(done, total);
            }
            if (cancelled.get()) {
                throw new InterruptedIOException("cancelled");
            }
            if (headLength < 4) {
                throw new Stop(ModelRules.WORDS_NOT_GGUF);   // shorter than a model's first bytes
            }
            out.getFD().sync();
        }
        return done;
    }

    // ================================================================ helpers

    /** One read; a read cut short by {@link #cancel()} (the connection closed under it) says so. */
    private int read(InputStream in, byte[] buf) throws IOException {
        try {
            return in.read(buf);
        } catch (IOException e) {
            if (cancelled.get()) {
                throw new InterruptedIOException("cancelled");
            }
            throw e;
        }
    }

    /** True when the file starts with the GGUF magic. */
    static boolean headIsGguf(File f) {
        byte[] head = new byte[4];
        try (InputStream in = new FileInputStream(f)) {
            int got = 0;
            while (got < 4) {
                int n = in.read(head, got, 4 - got);
                if (n <= 0) {
                    break;
                }
                got += n;
            }
            return ModelRules.ggufMagic(head, got);
        } catch (IOException e) {
            return false;
        }
    }

    static boolean noSpace(IOException e) {
        String m = String.valueOf(e.getMessage());
        return m.contains("ENOSPC") || m.contains("No space");
    }

    static void deleteFile(File f) {
        if (f != null && f.exists() && !f.delete()) {
            f.deleteOnExit();
        }
    }

    private static void closeQuietly(Closeable c) {
        if (c != null) {
            try {
                c.close();
            } catch (IOException | RuntimeException ignored) {
                // nothing more to do
            }
        }
    }

    /** The side file of a half-done download. */
    static final class Meta {
        final String url;
        final long total;
        final String etag;

        Meta(String url, long total, String etag) {
            this.url = url;
            this.total = total;
            this.etag = etag;
        }

        static Meta read(File f) {
            if (f == null || !f.isFile() || f.length() > 16 * 1024) {
                return null;
            }
            try {
                JSONObject o = new JSONObject(new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8));
                String url = o.optString("url", "");
                if (url.isEmpty()) {
                    return null;
                }
                String etag = ModelRules.strongEtag(o.optString("etag", ""));
                return new Meta(url, o.optLong("total", -1), etag);
            } catch (IOException | JSONException e) {
                return null;
            }
        }

        static void write(File f, String url, long total, String etag) throws IOException {
            JSONObject o = new JSONObject();
            try {
                o.put("url", url);
                o.put("total", total);
                if (etag != null) {
                    o.put("etag", etag);
                }
            } catch (JSONException e) {
                throw new IOException(e);
            }
            try (OutputStream out = new FileOutputStream(f)) {
                out.write(o.toString().getBytes(StandardCharsets.UTF_8));
            }
        }
    }

    // ================================================================ the real network

    /** Requests over HttpURLConnection: no redirects followed, no caches, no cookies set. */
    static final Opener HTTP = (url, headers) -> {
        if (!UpdateRules.allowedUrl(url)) {
            throw new IOException("not an https address");
        }
        HttpURLConnection c = (HttpURLConnection) URI.create(url).toURL().openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(CONNECT_TIMEOUT_MS);
        c.setReadTimeout(READ_TIMEOUT_MS);
        c.setUseCaches(false);
        c.setAllowUserInteraction(false);
        for (Map.Entry<String, String> h : headers.entrySet()) {
            c.setRequestProperty(h.getKey(), h.getValue());
        }
        return new Response() {
            @Override
            public int code() throws IOException {
                return c.getResponseCode();
            }

            @Override
            public String header(String name) {
                return c.getHeaderField(name);
            }

            @Override
            public InputStream body() throws IOException {
                return c.getInputStream();
            }

            @Override
            public void close() {
                c.disconnect();
            }
        };
    };
}
