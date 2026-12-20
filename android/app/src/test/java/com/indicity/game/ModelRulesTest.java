package com.indicity.game;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

import java.nio.charset.StandardCharsets;
import java.util.Random;

/** The model store's rules: links, hops, names, the GGUF magic, room, ids, requests. */
public class ModelRulesTest {

    private static String url(String pasted) {
        try {
            return ModelRules.downloadUrl(pasted);
        } catch (ModelRules.Refused e) {
            return "REFUSED: " + e.words;
        }
    }

    // ---------------------------------------------------------------- links

    @Test
    public void huggingFaceLinksAreTaken() {
        String good = "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q8_0.gguf";
        assertEquals(good, url(good));
        assertEquals(good, url("  " + good + "\n"));
        assertEquals(good, url(good + "?download=true"));
        assertEquals(good, url(good + "#top"));
        assertEquals("https://hf.co/a/b/resolve/main/c.gguf", url("https://hf.co/a/b/resolve/main/c.gguf"));
        assertEquals("https://huggingface.co/a/b/resolve/main/c.gguf", url("HTTPS://HuggingFace.CO/a/b/resolve/main/c.gguf"));
        assertEquals("https://huggingface.co/a/b/resolve/main/c.gguf", url("https://huggingface.co:443/a/b/resolve/main/c.gguf"));
        assertEquals("https://cdn-lfs.huggingface.co/x/c.GGUF", url("https://cdn-lfs.huggingface.co/x/c.GGUF"));
        assertEquals("https://cas-bridge.xethub.hf.co/x/c.gguf", url("https://cas-bridge.xethub.hf.co/x/c.gguf"));
        assertEquals("encoded names stay encoded",
                "https://huggingface.co/a/b/resolve/main/my%20model.gguf",
                url("https://huggingface.co/a/b/resolve/main/my%20model.gguf"));
    }

    @Test
    public void aPageLinkBecomesTheFileLink() {
        assertEquals("https://huggingface.co/a/b/resolve/main/c.gguf", url("https://huggingface.co/a/b/blob/main/c.gguf"));
        assertEquals("https://hf.co/a/b/resolve/main/c.gguf", url("https://hf.co/a/b/blob/main/c.gguf"));
        assertEquals("only the first blob", "https://huggingface.co/a/b/resolve/main/blob/c.gguf",
                url("https://huggingface.co/a/b/blob/main/blob/c.gguf"));
        assertEquals("https://huggingface.co/a/b/resolve/main/sub/c.gguf",
                url("https://huggingface.co/a/b/blob/main/sub/c.gguf?download=true"));
    }

    @Test
    public void onlyHttpsAndOnlyHuggingFaceFirst() {
        String onlyHf = "REFUSED: " + ModelRules.WORDS_ONLY_HF;
        String link = "REFUSED: " + ModelRules.WORDS_LINK;
        assertEquals(onlyHf, url("http://huggingface.co/a/b/resolve/main/c.gguf"));
        assertEquals(onlyHf, url("https://example.com/c.gguf"));
        assertEquals(onlyHf, url("https://huggingface.co.evil.com/a/b/resolve/main/c.gguf"));
        assertEquals(onlyHf, url("https://evilhuggingface.co/a/c.gguf"));
        assertEquals(onlyHf, url("https://evilhf.co/a/c.gguf"));
        assertEquals(onlyHf, url("https://hf.com/a/c.gguf"));
        assertEquals(onlyHf, url("https://127.0.0.1/c.gguf"));
        assertEquals(onlyHf, url("https://user@huggingface.co/a/b/resolve/main/c.gguf"));
        assertEquals(onlyHf, url("https://huggingface.co:8443/a/b/resolve/main/c.gguf"));
        assertEquals(link, url("ftp://huggingface.co/c.gguf"));
        assertEquals(link, url("file:///sdcard/c.gguf"));
        assertEquals(link, url("javascript:alert(1)//.gguf"));
        assertEquals(link, url("content://x/c.gguf"));
        assertEquals(link, url(""));
        assertEquals(link, url(null));
        assertEquals(link, url("huggingface.co/a/b/resolve/main/c.gguf"));
        assertEquals(link, url("https://huggingface.co/a/b/resolve/main/c.bin"));
        assertEquals(link, url("https://huggingface.co/a/b"));
        assertEquals(link, url("https://huggingface.co/a/b/resolve/main/c d.gguf"));
        assertEquals(link, url("https://huggingface.co/" + "x".repeat(5000) + ".gguf"));
    }

    @Test
    public void aSplitModelIsRefused() {
        assertEquals("REFUSED: " + ModelRules.WORDS_SPLIT,
                url("https://huggingface.co/a/b/resolve/main/big-00001-of-00003.gguf"));
        assertEquals("https://huggingface.co/a/b/resolve/main/m-00001-of-00001.gguf",
                url("https://huggingface.co/a/b/resolve/main/m-00001-of-00001.gguf"));
        assertTrue(ModelRules.isSplit("Q-00002-OF-00002.GGUF"));
        assertFalse(ModelRules.isSplit("plain.gguf"));
        assertFalse(ModelRules.isSplit(null));
    }

    @Test
    public void firstHost() {
        assertTrue(ModelRules.firstHostAllowed("huggingface.co"));
        assertTrue(ModelRules.firstHostAllowed("HF.CO"));
        assertTrue(ModelRules.firstHostAllowed("huggingface.co."));
        assertTrue(ModelRules.firstHostAllowed("cdn-lfs.huggingface.co"));
        assertTrue(ModelRules.firstHostAllowed("a.b.hf.co"));
        assertFalse(ModelRules.firstHostAllowed(".hf.co"));
        assertFalse(ModelRules.firstHostAllowed("hf.co.evil"));
        assertFalse(ModelRules.firstHostAllowed("xhf.co"));
        assertFalse(ModelRules.firstHostAllowed(""));
        assertFalse(ModelRules.firstHostAllowed(null));
    }

    @Test
    public void redirectHops() {
        String from = "https://huggingface.co/a/b/resolve/main/c.gguf";
        assertTrue(ModelRules.isRedirect(302));
        assertTrue(ModelRules.isRedirect(307));
        assertTrue(ModelRules.isRedirect(308));
        assertFalse(ModelRules.isRedirect(200));
        assertFalse(ModelRules.isRedirect(304));
        assertEquals("a later hop may be any https host", "https://cas-bridge.xethub.hf.co/x?sig=1",
                ModelRules.nextHop(from, "https://cas-bridge.xethub.hf.co/x?sig=1"));
        assertEquals("https://us.aws.cdn.example/x", ModelRules.nextHop(from, "https://us.aws.cdn.example/x"));
        assertEquals("a relative hop stays on the host", "https://huggingface.co/api/resolve-cache/c.gguf",
                ModelRules.nextHop(from, "/api/resolve-cache/c.gguf"));
        assertNull("never leaves https", ModelRules.nextHop(from, "http://cdn.example/x"));
        assertNull(ModelRules.nextHop(from, "ftp://cdn.example/x"));
        assertNull(ModelRules.nextHop(from, "https://user:pw@cdn.example/x"));
        assertNull(ModelRules.nextHop(from, ""));
        assertNull(ModelRules.nextHop(from, null));
        assertNull(ModelRules.nextHop(from, "https://"));
        assertEquals(8, ModelRules.MAX_REDIRECTS);
    }

    // ---------------------------------------------------------------- names

    @Test
    public void namesFromLinks() {
        assertEquals("SmolLM2-135M-Instruct-Q8_0.gguf",
                ModelRules.nameFromUrl("https://huggingface.co/a/b/resolve/main/SmolLM2-135M-Instruct-Q8_0.gguf"));
        assertEquals("my model.gguf", ModelRules.nameFromUrl("https://huggingface.co/a/b/resolve/main/my%20model.gguf"));
        assertEquals("a_b.gguf", ModelRules.nameFromUrl("https://huggingface.co/a/b/resolve/main/a%2Fb.gguf"));
        assertEquals("model.gguf", ModelRules.nameFromUrl("not a url"));
        assertEquals("model.gguf", ModelRules.nameFromUrl(null));
    }

    @Test
    public void namesAreCleaned() {
        assertEquals("model.gguf", ModelRules.cleanName(null));
        assertEquals("model.gguf", ModelRules.cleanName("   "));
        assertEquals("model.gguf", ModelRules.cleanName("..."));
        assertEquals("gguf", ModelRules.cleanName(".gguf"));
        assertEquals("Qwen3 1.7B (Q4_K_M) [x],+.gguf", ModelRules.cleanName("  Qwen3   1.7B\t(Q4_K_M) [x],+.gguf "));
        assertEquals("_.._evil.gguf", ModelRules.cleanName("/../evil.gguf"));
        assertEquals("a_b_c_d_e.gguf", ModelRules.cleanName("a\"b<c>d\u202ee.gguf"));
        assertEquals("a_b.gguf", ModelRules.cleanName("a\u0000b.gguf"));
        assertEquals("हिंदी मॉडल.gguf", ModelRules.cleanName("हिंदी मॉडल.gguf"));
        assertEquals("a_b.gguf", ModelRules.cleanName("a\ud83c\udf06b.gguf"));
        String longName = "x".repeat(300) + ".gguf";
        String cut = ModelRules.cleanName(longName);
        assertEquals(ModelRules.MAX_NAME_CHARS, cut.length());
        assertTrue(cut.endsWith(".gguf"));
        assertEquals(ModelRules.MAX_NAME_CHARS, ModelRules.cleanName("y".repeat(200)).length());
    }

    // ---------------------------------------------------------------- files, room, ids

    @Test
    public void ggufMagic() {
        assertTrue(ModelRules.ggufMagic("GGUF\u0003\u0000".getBytes(StandardCharsets.ISO_8859_1), 6));
        assertTrue(ModelRules.ggufMagic("GGUF".getBytes(StandardCharsets.ISO_8859_1), 4));
        assertFalse(ModelRules.ggufMagic("GGUF".getBytes(StandardCharsets.ISO_8859_1), 3));
        assertFalse(ModelRules.ggufMagic("GGML".getBytes(StandardCharsets.ISO_8859_1), 4));
        assertFalse(ModelRules.ggufMagic("gguf".getBytes(StandardCharsets.ISO_8859_1), 4));
        assertFalse(ModelRules.ggufMagic("<!DOCTYPE html>".getBytes(StandardCharsets.ISO_8859_1), 15));
        assertFalse(ModelRules.ggufMagic(new byte[2], 2));
        assertFalse(ModelRules.ggufMagic(null, 4));
    }

    @Test
    public void room() {
        long mb = 1024 * 1024;
        assertEquals(300 * mb, ModelRules.RESERVE_BYTES);
        assertTrue(ModelRules.enoughRoom(1300 * mb, 1000 * mb));
        assertFalse(ModelRules.enoughRoom(1300 * mb - 1, 1000 * mb));
        assertFalse(ModelRules.enoughRoom(200 * mb, 0));
        assertTrue(ModelRules.enoughRoom(300 * mb, -5));
        assertTrue("Android did not say: try", ModelRules.enoughRoom(-1, 1000 * mb));
        assertEquals(16L * 1024 * mb, ModelRules.MAX_MODEL_BYTES);
    }

    @Test
    public void ids() {
        Random r = new Random(1);
        String id = ModelRules.newId(1_766_000_000_000L, r);
        assertTrue(id, ModelRules.validId(id));
        assertTrue(id.startsWith(Long.toString(1_766_000_000_000L, 36)));
        assertEquals(Long.toString(1_766_000_000_000L, 36).length() + 4, id.length());
        assertFalse(ModelRules.validId(null));
        assertFalse(ModelRules.validId(""));
        assertFalse(ModelRules.validId("abc"));
        assertFalse(ModelRules.validId("../abcd"));
        assertFalse(ModelRules.validId("ABCD"));
        assertFalse(ModelRules.validId("abcd.gguf"));
        assertFalse(ModelRules.validId("a".repeat(33)));
    }

    @Test
    public void partKeyIsStablePerLink() {
        String a = ModelRules.partKey("https://huggingface.co/a/b/resolve/main/c.gguf");
        assertEquals(a, ModelRules.partKey("https://huggingface.co/a/b/resolve/main/c.gguf"));
        assertFalse(a.equals(ModelRules.partKey("https://huggingface.co/a/b/resolve/main/d.gguf")));
        assertTrue(a, a.matches("dl-[0-9a-f]{16}"));
    }

    @Test
    public void contentRange() {
        assertArrayEquals(new long[] {100, 199, 1000}, ModelRules.contentRange("bytes 100-199/1000"));
        assertArrayEquals(new long[] {0, 0, -1}, ModelRules.contentRange("bytes 0-0/*"));
        assertNull(ModelRules.contentRange("bytes 200-100/1000"));
        assertNull(ModelRules.contentRange("bytes 100-1000/1000"));
        assertNull(ModelRules.contentRange("bytes */1000"));
        assertNull(ModelRules.contentRange("items 1-2/3"));
        assertNull(ModelRules.contentRange(null));
        assertEquals(12, ModelRules.length(" 12 "));
        assertEquals(-1, ModelRules.length("-3"));
        assertEquals(-1, ModelRules.length("x"));
        assertEquals(-1, ModelRules.length(null));
        assertEquals("\"abc\"", ModelRules.strongEtag(" \"abc\" "));
        assertNull(ModelRules.strongEtag("W/\"abc\""));
        assertNull(ModelRules.strongEtag("abc"));
        assertNull(ModelRules.strongEtag(null));
    }

    @Test
    public void httpWords() {
        assertEquals(ModelRules.WORDS_SIGN_IN, ModelRules.httpWords(401));
        assertEquals(ModelRules.WORDS_SIGN_IN, ModelRules.httpWords(403));
        assertEquals(ModelRules.WORDS_NOT_FOUND, ModelRules.httpWords(404));
        assertEquals(ModelRules.WORDS_HF_BUSY, ModelRules.httpWords(429));
        assertEquals(ModelRules.WORDS_HF_DOWN, ModelRules.httpWords(503));
        assertEquals(ModelRules.WORDS_HF_REFUSED, ModelRules.httpWords(400));
    }

    // ---------------------------------------------------------------- requests

    @Test
    public void requests() {
        assertNull(ModelRules.requestProblem("{\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}],\"max_tokens\":8}"));
        assertEquals(ModelRules.WORDS_REQUEST, ModelRules.requestProblem(null));
        assertEquals(ModelRules.WORDS_REQUEST, ModelRules.requestProblem(""));
        assertEquals(ModelRules.WORDS_REQUEST, ModelRules.requestProblem("{\"messages\":[]}"));
        assertEquals(ModelRules.WORDS_REQUEST, ModelRules.requestProblem("{\"prompt\":\"x\"}"));
        assertEquals(ModelRules.WORDS_REQUEST, ModelRules.requestProblem("[1,2]"));
        assertEquals(ModelRules.WORDS_REQUEST, ModelRules.requestProblem("{broken"));
        String big = "{\"messages\":[{\"role\":\"user\",\"content\":\"" + "x".repeat(ModelRules.MAX_REQUEST_CHARS) + "\"}]}";
        assertEquals(ModelRules.WORDS_REQUEST_LONG, ModelRules.requestProblem(big));
    }

    @Test
    public void engineWords() {
        assertEquals("Not enough memory for this model", ModelRules.engineWords(" Not enough memory for this model "));
        assertEquals(ModelRules.WORDS_ENGINE, ModelRules.engineWords(null));
        assertEquals(ModelRules.WORDS_ENGINE, ModelRules.engineWords("  "));
        assertEquals(300, ModelRules.engineWords("x".repeat(1000)).length());
        assertEquals("busy", ModelRules.WORDS_BUSY);
    }

    @Test
    public void refusedCarriesWords() {
        try {
            ModelRules.downloadUrl("https://example.com/x.gguf");
            fail();
        } catch (ModelRules.Refused e) {
            assertEquals(ModelRules.WORDS_ONLY_HF, e.words);
        }
    }
}
