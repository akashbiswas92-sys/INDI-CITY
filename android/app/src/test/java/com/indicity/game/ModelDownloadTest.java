package com.indicity.game;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Downloads against a pretend Hugging Face: hops, resuming, refusals. No network. */
public class ModelDownloadTest {

    private static final String URL = "https://huggingface.co/a/b/resolve/main/tiny.gguf";
    private static final String CDN = "https://cas-bridge.xethub.hf.co/xet/tiny?sig=abc";
    private static final long GB = 1024L * 1024 * 1024;

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private File part;
    private File meta;
    private FakeWeb web;
    private long free;
    private final List<long[]> progress = new ArrayList<>();

    @Before
    public void setUp() throws IOException {
        File dir = tmp.newFolder("models");
        part = new File(dir, "dl-x.part");
        meta = new File(dir, "dl-x.json");
        web = new FakeWeb();
        free = 100 * GB;
    }

    private long run(ModelDownload d) throws IOException, ModelDownload.Stop {
        return d.download(URL, part, meta, web, () -> free, (done, total) -> progress.add(new long[] {done, total}));
    }

    private long run() throws IOException, ModelDownload.Stop {
        return run(new ModelDownload());
    }

    private String stopWords() throws IOException {
        try {
            run();
            fail("should have been refused");
            return null;
        } catch (ModelDownload.Stop e) {
            return e.words;
        }
    }

    // ---------------------------------------------------------------- the normal way

    @Test
    public void downloadsThroughARedirectAndSendsNoCookies() throws Exception {
        byte[] file = model(700_000);
        web.redirect(URL, CDN);
        web.serve(CDN, file, "\"etag-1\"");
        assertEquals(file.length, run());
        assertArrayEquals(file, Files.readAllBytes(part.toPath()));
        assertEquals(2, web.asked.size());
        assertEquals(URL, web.asked.get(0).url);
        assertEquals(CDN, web.asked.get(1).url);
        for (Asked a : web.asked) {
            assertEquals("IndiCityApp", a.headers.get("User-Agent"));
            assertEquals("identity", a.headers.get("Accept-Encoding"));
            for (String k : a.headers.keySet()) {
                assertFalse(k, k.equalsIgnoreCase("Cookie") || k.equalsIgnoreCase("Authorization"));
            }
            assertNull("a fresh download asks for the whole file", a.headers.get("Range"));
        }
        ModelDownload.Meta m = ModelDownload.Meta.read(meta);
        assertEquals(URL, m.url);
        assertEquals(file.length, m.total);
        assertEquals("\"etag-1\"", m.etag);
        long[] last = progress.get(progress.size() - 1);
        assertEquals(file.length, last[0]);
        assertEquals(file.length, last[1]);
    }

    @Test
    public void withoutALengthItStillWorks() throws Exception {
        byte[] file = model(5000);
        web.serve(URL, file, null);
        web.noLength = true;
        assertEquals(file.length, run());
        assertEquals(-1, progress.get(0)[1]);
    }

    // ---------------------------------------------------------------- refusals

    @Test
    public void theFirstAddressMustBeHuggingFace() throws Exception {
        ModelDownload d = new ModelDownload();
        try {
            d.download("https://example.com/a.gguf", part, meta, web, () -> free, (a, b) -> { });
            fail();
        } catch (ModelDownload.Stop e) {
            assertEquals(ModelRules.WORDS_ONLY_HF, e.words);
        }
        try {
            d.download("https://huggingface.co/a/b/blob/main/tiny.gguf", part, meta, web, () -> free, (a, b) -> { });
            fail("only links already made whole are taken here");
        } catch (ModelDownload.Stop e) {
            assertEquals(ModelRules.WORDS_LINK, e.words);
        }
        assertTrue(web.asked.isEmpty());
    }

    @Test
    public void aHopToPlainHttpIsNeverAsked() throws Exception {
        web.redirect(URL, "http://cdn.example/tiny.gguf");
        assertEquals(ModelRules.WORDS_REDIRECT, stopWords());
        assertEquals(1, web.asked.size());
    }

    @Test
    public void atMostEightRedirects() throws Exception {
        String at = URL;
        for (int i = 0; i < 9; i++) {
            String next = "https://cdn" + i + ".example/tiny.gguf";
            web.redirect(at, next);
            at = next;
        }
        web.serve(at, model(100), null);
        assertEquals(ModelRules.WORDS_REDIRECT, stopWords());
        assertEquals("the first address and 8 hops", 9, web.asked.size());

        web = new FakeWeb();
        at = URL;
        for (int i = 0; i < 8; i++) {
            String next = "https://cdn" + i + ".example/tiny.gguf";
            web.redirect(at, next);
            at = next;
        }
        web.serve(at, model(100), null);
        assertEquals(100, run());
    }

    @Test
    public void notAModel() throws Exception {
        web.serve(URL, "<!DOCTYPE html><html>sign in</html>".getBytes(StandardCharsets.UTF_8), null);
        assertEquals(ModelRules.WORDS_NOT_GGUF, stopWords());
        web.serve(URL, "GG".getBytes(StandardCharsets.UTF_8), null);
        assertEquals(ModelRules.WORDS_NOT_GGUF, stopWords());
    }

    @Test
    public void answersThatAreNotTheFile() throws Exception {
        web.fail(URL, 404);
        assertEquals(ModelRules.WORDS_NOT_FOUND, stopWords());
        web.fail(URL, 401);
        assertEquals(ModelRules.WORDS_SIGN_IN, stopWords());
        web.fail(URL, 503);
        assertEquals(ModelRules.WORDS_HF_DOWN, stopWords());
    }

    @Test
    public void tooBigAndNoRoom() throws Exception {
        web.serve(URL, model(100), null);
        web.fakeLength = 17 * GB;
        assertEquals(ModelRules.WORDS_TOO_BIG, stopWords());
        web.fakeLength = -1;
        free = 300L * 1024 * 1024 + 50;      // 300 MB must stay free after the file
        assertEquals(ModelRules.WORDS_SPACE, stopWords());
        free = -1;                            // Android does not say: go ahead
        assertEquals(100, run());
    }

    @Test
    public void moreThanTheLengthIsDamage() throws Exception {
        web.serve(URL, model(1000), null);
        web.fakeLength = 500;
        assertEquals(ModelRules.WORDS_DAMAGED, stopWords());
    }

    // ---------------------------------------------------------------- going on after a cut

    @Test
    public void aCutDownloadGoesOnWithRangeOnEveryHop() throws Exception {
        byte[] file = model(900_000);
        web.redirect(URL, CDN);
        web.serve(CDN, file, "\"e1\"");
        web.cutAfter = 300_000;
        try {
            run();
            fail("the network was cut");
        } catch (ModelDownload.Stop e) {
            fail(e.words);
        } catch (IOException expected) {
            // kept for a new try
        }
        long have = part.length();
        assertTrue(have > 0 && have < file.length);
        assertTrue(meta.isFile());

        web.cutAfter = -1;
        web.asked.clear();
        assertEquals(file.length, run());
        assertArrayEquals(file, Files.readAllBytes(part.toPath()));
        assertEquals(2, web.asked.size());
        for (Asked a : web.asked) {
            assertEquals("bytes=" + have + "-", a.headers.get("Range"));
            assertEquals("\"e1\"", a.headers.get("If-Range"));
        }
        assertEquals(206, web.lastCode);
    }

    @Test
    public void aServerThatIgnoresRangeStartsAgain() throws Exception {
        byte[] file = model(50_000);
        web.serve(URL, file, null);
        web.cutAfter = 20_000;
        try {
            run();
            fail();
        } catch (IOException expected) {
            // cut
        }
        web.cutAfter = -1;
        web.noRanges = true;
        assertEquals(file.length, run());
        assertArrayEquals(file, Files.readAllBytes(part.toPath()));
    }

    @Test
    public void aWrongRangeStartsAgain() throws Exception {
        byte[] file = model(50_000);
        web.serve(URL, file, null);
        web.cutAfter = 20_000;
        try {
            run();
            fail();
        } catch (IOException expected) {
            // cut
        }
        web.cutAfter = -1;
        web.wrongRange = true;
        assertEquals(file.length, run());
        assertArrayEquals(file, Files.readAllBytes(part.toPath()));
        assertNull("the second round asked for the whole file", web.asked.get(web.asked.size() - 1).headers.get("Range"));
    }

    @Test
    public void anotherLinkDoesNotGoOnFromThePart() throws Exception {
        Files.write(part.toPath(), model(10));
        ModelDownload.Meta.write(meta, "https://huggingface.co/a/b/resolve/main/other.gguf", 99, null);
        byte[] file = model(3000);
        web.serve(URL, file, null);
        assertEquals(file.length, run());
        assertNull(web.asked.get(0).headers.get("Range"));
        assertArrayEquals(file, Files.readAllBytes(part.toPath()));
    }

    @Test
    public void alreadyAllThere() throws Exception {
        byte[] file = model(3000);
        Files.write(part.toPath(), file);
        ModelDownload.Meta.write(meta, URL, file.length, null);
        web.serve(URL, file, null);
        assertEquals(file.length, run());
        assertEquals(416, web.lastCode);
    }

    @Test
    public void anEarlyEndIsKeptForANewTry() throws Exception {
        web.serve(URL, model(5000), null);
        web.fakeLength = 9000;
        try {
            run();
            fail();
        } catch (ModelDownload.Stop e) {
            fail(e.words);
        } catch (IOException expected) {
            assertEquals(5000, part.length());
        }
    }

    @Test
    public void cancelStopsAtTheNextBlock() throws Exception {
        web.serve(URL, model(3_000_000), null);
        ModelDownload d = new ModelDownload();
        try {
            d.download(URL, part, meta, web, () -> free, (done, total) -> d.cancel());
            fail();
        } catch (InterruptedIOException expected) {
            assertTrue(d.isCancelled());
            assertFalse(d.keepsPart());
        }
        ModelDownload d2 = new ModelDownload();
        d2.interrupt();
        assertTrue(d2.isCancelled());
        assertTrue(d2.keepsPart());
    }

    // ---------------------------------------------------------------- copying a picked file

    @Test
    public void copyChecksTheFile() throws Exception {
        ModelDownload d = new ModelDownload();
        byte[] file = model(400_000);
        assertEquals(file.length, d.copy(new ByteArrayInputStream(file), part, 0, file.length, () -> free, (a, b) -> { }));
        assertArrayEquals(file, Files.readAllBytes(part.toPath()));
        try {
            d.copy(new ByteArrayInputStream("PK\u0003\u0004zip".getBytes(StandardCharsets.ISO_8859_1)), part, 0, -1,
                    () -> free, (a, b) -> { });
            fail();
        } catch (ModelDownload.Stop e) {
            assertEquals(ModelRules.WORDS_NOT_GGUF, e.words);
        }
        try {
            d.copy(new ByteArrayInputStream(new byte[0]), part, 0, -1, () -> free, (a, b) -> { });
            fail();
        } catch (ModelDownload.Stop e) {
            assertEquals(ModelRules.WORDS_NOT_GGUF, e.words);
        }
        assertTrue(ModelDownload.headIsGguf(writeTemp(model(10))));
        assertFalse(ModelDownload.headIsGguf(writeTemp("GGU".getBytes(StandardCharsets.ISO_8859_1))));
        assertFalse(ModelDownload.headIsGguf(new File(tmp.getRoot(), "missing")));
    }

    @Test
    public void metaFile() throws Exception {
        assertNull(ModelDownload.Meta.read(meta));
        Files.write(meta.toPath(), "{broken".getBytes(StandardCharsets.UTF_8));
        assertNull(ModelDownload.Meta.read(meta));
        ModelDownload.Meta.write(meta, URL, 5, "W/\"weak\"");
        assertNull("a weak ETag is never used to go on", ModelDownload.Meta.read(meta).etag);
    }

    // ---------------------------------------------------------------- helpers

    private File writeTemp(byte[] b) throws IOException {
        File f = tmp.newFile();
        Files.write(f.toPath(), b);
        return f;
    }

    /** Bytes that start like a GGUF file. */
    private static byte[] model(int length) {
        byte[] b = new byte[length];
        for (int i = 0; i < length; i++) {
            b[i] = (byte) (i * 31 + 7);
        }
        if (length >= 4) {
            b[0] = 'G';
            b[1] = 'G';
            b[2] = 'U';
            b[3] = 'F';
        }
        return b;
    }

    private static final class Asked {
        final String url;
        final Map<String, String> headers;

        Asked(String url, Map<String, String> headers) {
            this.url = url;
            this.headers = new LinkedHashMap<>(headers);
        }
    }

    /** A pretend web: redirects, files (with Range), failures. */
    private static final class FakeWeb implements ModelDownload.Opener {
        final Map<String, String> redirects = new HashMap<>();
        final Map<String, byte[]> files = new HashMap<>();
        final Map<String, String> etags = new HashMap<>();
        final Map<String, Integer> failures = new HashMap<>();
        final List<Asked> asked = new ArrayList<>();
        long cutAfter = -1;
        long fakeLength = -1;
        boolean noLength;
        boolean noRanges;
        boolean wrongRange;
        int lastCode;

        void redirect(String from, String to) {
            redirects.put(from, to);
        }

        void serve(String url, byte[] body, String etag) {
            failures.remove(url);
            files.put(url, body);
            if (etag != null) {
                etags.put(url, etag);
            }
        }

        void fail(String url, int code) {
            files.remove(url);
            failures.put(url, code);
        }

        @Override
        public ModelDownload.Response open(String url, Map<String, String> headers) {
            asked.add(new Asked(url, headers));
            Map<String, String> out = new HashMap<>();
            if (redirects.containsKey(url)) {
                out.put("Location", redirects.get(url));
                return answer(302, out, new byte[0]);
            }
            if (failures.containsKey(url) || !files.containsKey(url)) {
                return answer(failures.getOrDefault(url, 404), out, new byte[0]);
            }
            byte[] body = files.get(url);
            if (etags.containsKey(url)) {
                out.put("ETag", etags.get(url));
            }
            String range = headers.get("Range");
            if (range != null && !noRanges) {
                long from = Long.parseLong(range.substring("bytes=".length(), range.length() - 1));
                if (from >= body.length) {
                    out.put("Content-Range", "bytes */" + body.length);
                    return answer(416, out, new byte[0]);
                }
                long start = wrongRange ? 0 : from;
                byte[] rest = new byte[(int) (body.length - start)];
                System.arraycopy(body, (int) start, rest, 0, rest.length);
                out.put("Content-Range", "bytes " + start + "-" + (body.length - 1) + "/" + body.length);
                out.put("Content-Length", String.valueOf(rest.length));
                return answer(206, out, rest);
            }
            if (!noLength) {
                out.put("Content-Length", String.valueOf(fakeLength >= 0 ? fakeLength : body.length));
            }
            return answer(200, out, body);
        }

        private ModelDownload.Response answer(int code, Map<String, String> headers, byte[] body) {
            lastCode = code;
            final long cut = cutAfter;
            return new ModelDownload.Response() {
                @Override
                public int code() {
                    return code;
                }

                @Override
                public String header(String name) {
                    return headers.get(name);
                }

                @Override
                public InputStream body() {
                    InputStream in = new ByteArrayInputStream(body);
                    if (cut < 0) {
                        return in;
                    }
                    return new InputStream() {
                        long sent;

                        @Override
                        public int read() throws IOException {
                            byte[] one = new byte[1];
                            return read(one, 0, 1) < 0 ? -1 : one[0] & 255;
                        }

                        @Override
                        public int read(byte[] b, int off, int len) throws IOException {
                            if (sent >= cut) {
                                throw new IOException("connection reset");
                            }
                            int n = in.read(b, off, (int) Math.min(len, cut - sent));
                            if (n > 0) {
                                sent += n;
                            }
                            return n;
                        }
                    };
                }

                @Override
                public void close() {
                }
            };
        }
    }
}
