package com.indicity.game;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Assume;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.File;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * A real download from huggingface.co (a tiny chat model), through the real redirects to its
 * storage host, cut off and gone on with by Range.
 *
 * Needs the network, so it is skipped unless the environment variable INDI_NET_TEST is set:
 *   INDI_NET_TEST=1     the first few MB, cut and resumed twice (quick)
 *   INDI_NET_TEST=full  and then the whole file (about 145 MB)
 * INDI_NET_TEST_SAME=/path/to/the/same.gguf compares the bytes with a copy fetched before.
 */
public class HuggingFaceDownloadTest {

    private static final String URL =
            "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q8_0.gguf";
    private static final long MB = 1024 * 1024;

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private final List<String> asked = new ArrayList<>();
    private String mode;

    @Before
    public void onlyWhenAsked() {
        mode = System.getenv("INDI_NET_TEST");
        Assume.assumeTrue("set INDI_NET_TEST=1 to run the real download", mode != null && !mode.isEmpty());
    }

    private final ModelDownload.Opener recording = (url, headers) -> {
        synchronized (asked) {
            asked.add(url.replaceAll("\\?.*", "?…") + " " + headers.get("Range") + " " + headers.get("If-Range"));
            for (Map.Entry<String, String> h : headers.entrySet()) {
                String k = h.getKey();
                if (k.equalsIgnoreCase("Cookie") || k.equalsIgnoreCase("Authorization")) {
                    fail("sent " + k);
                }
            }
        }
        return ModelDownload.HTTP.open(url, headers);
    };

    /** Downloads until at least {@code stopAt} bytes are in the part, then stops (keeping it). */
    private void until(File part, File meta, long stopAt) throws Exception {
        ModelDownload d = new ModelDownload();
        try {
            d.download(URL, part, meta, recording, () -> -1, (done, total) -> {
                if (done >= stopAt) {
                    d.interrupt();
                }
            });
            fail("the whole file came before it was stopped");
        } catch (InterruptedIOException expected) {
            assertTrue(d.keepsPart());
        }
    }

    @Test
    public void realDownloadIsCutAndGoesOn() throws Exception {
        File dir = tmp.newFolder("models");
        File part = new File(dir, ModelRules.partKey(URL) + ".part");
        File meta = new File(dir, ModelRules.partKey(URL) + ".json");

        until(part, meta, 3 * MB);
        long first = part.length();
        assertTrue(first >= 3 * MB);
        assertTrue(ModelDownload.headIsGguf(part));
        ModelDownload.Meta m = ModelDownload.Meta.read(meta);
        assertTrue("the length is known: " + m.total, m.total > 100 * MB && m.total < 200 * MB);

        until(part, meta, first + 3 * MB);
        long second = part.length();
        assertTrue(second >= first + 3 * MB);
        boolean resumed = false;
        for (String a : asked) {
            resumed |= a.contains("bytes=" + first + "-");
        }
        assertTrue("asked with Range: " + asked, resumed);
        System.out.println("HuggingFaceDownloadTest asked: " + asked);

        String same = System.getenv("INDI_NET_TEST_SAME");
        if (same != null && new File(same).isFile()) {
            byte[] got = Files.readAllBytes(part.toPath());
            byte[] want = new byte[got.length];
            try (InputStream in = Files.newInputStream(new File(same).toPath())) {
                int off = 0;
                while (off < want.length) {
                    int n = in.read(want, off, want.length - off);
                    if (n <= 0) {
                        break;
                    }
                    off += n;
                }
            }
            assertArrayEquals("the glued part is the file's start", want, got);
        }

        if ("full".equals(mode)) {
            long size = new ModelDownload().download(URL, part, meta, recording, () -> -1, (a, b) -> { });
            assertEquals(m.total, size);
            assertEquals(size, part.length());
            if (same != null && new File(same).isFile()) {
                assertEquals(new File(same).length(), size);
                assertTrue(Arrays.equals(Files.readAllBytes(new File(same).toPath()), Files.readAllBytes(part.toPath())));
            }
        }
    }
}
