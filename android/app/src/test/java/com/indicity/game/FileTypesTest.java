package com.indicity.game;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class FileTypesTest {

    private static final String[] ANY = {"*/*"};

    @Test
    public void realKindsNarrowThePicker() {
        assertArrayEquals(new String[] {"video/*"}, FileTypes.pickerTypes(new String[] {"video/*"}));
        assertArrayEquals(new String[] {"image/*"}, FileTypes.pickerTypes(new String[] {"image/*"}));
        assertArrayEquals(new String[] {"image/png", "image/jpeg"},
                FileTypes.pickerTypes(new String[] {"image/png, image/jpeg"}));
        assertArrayEquals(new String[] {"image/*", "video/*"},
                FileTypes.pickerTypes(new String[] {"image/*", "VIDEO/*", "image/*"}));
    }

    @Test
    public void fileEndingsOrNothingMeanAnyFile() {
        assertArrayEquals(ANY, FileTypes.pickerTypes(null));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[0]));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {""}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {null}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {".glb,.gltf"}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {".gguf,application/octet-stream"}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {".glb", ".gltf", ".fbx", ".obj"}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {".json"}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {"image/*", ".png"}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {"*/*"}));
        assertArrayEquals(ANY, FileTypes.pickerTypes(new String[] {"application/octet-stream"}));
    }

    @Test
    public void theAppPickerShowsWhatThePageAsksFor() {
        java.util.List<String> glb = FileTypes.acceptList(new String[] {".glb,.GLTF", "fbx"});
        assertEquals(java.util.Arrays.asList(".glb", ".gltf", ".fbx"), glb);
        assertTrue(FileTypes.accepts(glb, "Hero.GLB", "application/octet-stream"));
        assertTrue(FileTypes.accepts(glb, "a.fbx", null));
        assertFalse(FileTypes.accepts(glb, "a.png", "image/png"));
        assertFalse("just the ending is no name", FileTypes.accepts(glb, ".glb", null));
        assertFalse("hidden files never", FileTypes.accepts(glb, ".x.glb", null));
        assertFalse(FileTypes.accepts(glb, "aglb", null));

        java.util.List<String> img = FileTypes.acceptList(new String[] {"image/*", "application/json"});
        assertTrue(FileTypes.accepts(img, "x.png", "image/png"));
        assertTrue(FileTypes.accepts(img, "x.json", "application/json"));
        assertFalse(FileTypes.accepts(img, "x.mp4", "video/mp4"));
        assertFalse(FileTypes.accepts(img, "x.png", null));

        java.util.List<String> model = FileTypes.acceptList(new String[] {".gguf,application/octet-stream"});
        assertTrue(FileTypes.accepts(model, "Qwen3-1.7B-Q4_K_M.gguf", "application/octet-stream"));
        assertFalse("next to an ending, octet-stream does not let every file in",
                FileTypes.accepts(model, "song.mp3", "application/octet-stream"));
        assertTrue(FileTypes.accepts(FileTypes.acceptList(new String[] {"application/octet-stream"}), "a.bin", "x/y"));

        assertTrue(FileTypes.accepts(FileTypes.acceptList(null), "any.thing", null));
        assertTrue(FileTypes.accepts(FileTypes.acceptList(new String[] {"*/*"}), "a", null));
        assertTrue(FileTypes.accepts(FileTypes.acceptList(new String[] {""}), "a", null));
        assertFalse(FileTypes.accepts(FileTypes.acceptList(null), "", null));
    }

    @Test
    public void pickedNotesTellTheKindAndSizeButNeverTheName() {
        assertEquals("file picked: .glb, 2.0 MB", FileTypes.pickedNote("My Secret Name.GLB", 2L * 1024 * 1024));
        assertEquals("file picked: a file", FileTypes.pickedNote("noending", -1));
        assertEquals("file picked: a file", FileTypes.pickedNote(null, -1));
        assertEquals("file picked: a file, 12 B", FileTypes.pickedNote("a.waytoolongending", 12));
    }

    @Test
    public void sizes() {
        assertEquals("", FileTypes.sizeText(-1));
        assertEquals("12 B", FileTypes.sizeText(12));
        assertEquals("2 KB", FileTypes.sizeText(2048));
        assertEquals("2.5 MB", FileTypes.sizeText(2_621_440));
        assertEquals("1.1 GB", FileTypes.sizeText(1_181_116_006L));
    }

    @Test
    public void mimeTypeShape() {
        assertTrue(FileTypes.isMimeType("video/*"));
        assertTrue(FileTypes.isMimeType("application/vnd.android.package-archive"));
        assertTrue(FileTypes.isMimeType("image/svg+xml"));
        assertFalse(FileTypes.isMimeType(null));
        assertFalse(FileTypes.isMimeType(".glb"));
        assertFalse(FileTypes.isMimeType("video"));
        assertFalse(FileTypes.isMimeType("/x"));
        assertFalse(FileTypes.isMimeType("x/"));
        assertFalse(FileTypes.isMimeType("a/b/c"));
        assertFalse(FileTypes.isMimeType("text/plain; charset=utf-8"));
    }

    @Test
    public void theGamesOwnNamesStayAsTheyAre() {
        assertEquals("indi-city-log-2026-12-19-1830.txt", FileTypes.safeName("indi-city-log-2026-12-19-1830.txt"));
        assertEquals("vice-world-My World-2026-12-19.json", FileTypes.safeName("vice-world-My World-2026-12-19.json"));
        assertEquals("table.csv", FileTypes.safeName("table.csv"));
        assertEquals("Notes.json", FileTypes.safeName("Notes.JSON"));
    }

    @Test
    public void namesCannotLeaveDownloadsOrBecomeAnApp() {
        assertEquals("evil.apk.txt", FileTypes.safeName("../../evil.apk"));
        assertEquals("passwd.txt", FileTypes.safeName("/etc/passwd"));
        assertEquals("x.txt", FileTypes.safeName("C:\\Windows\\x"));
        assertEquals("bashrc.txt", FileTypes.safeName(".bashrc"));
        assertEquals("page.html.txt", FileTypes.safeName("page.html"));
        assertEquals("run.sh.txt", FileTypes.safeName("run.sh"));
        assertEquals("a_b_c.txt", FileTypes.safeName("a:b*c"));
        assertEquals("_.txt", FileTypes.safeName("\u0000"));
        assertEquals("indi-city.txt", FileTypes.safeName(null));
        assertEquals("indi-city.txt", FileTypes.safeName(""));
        assertEquals("indi-city.txt", FileTypes.safeName("..."));
        assertEquals("json.txt", FileTypes.safeName(".json"));          // a hidden file is never made
        assertEquals("x.txt", FileTypes.safeName("x."));
        assertEquals("____.txt", FileTypes.safeName("\u0939\u093f\u0902\u0926"));
    }

    @Test
    public void namesAreAtMost80Characters() {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 300; i++) {
            b.append('a');
        }
        String n = FileTypes.safeName(b + ".json");
        assertEquals(80, n.length());
        assertTrue(n.endsWith(".json"));
        assertEquals(80, FileTypes.safeName(b.toString()).length());
        StringBuilder huge = new StringBuilder();
        for (int i = 0; i < 100_000; i++) {
            huge.append("ab/");
        }
        assertEquals("ab.json", FileTypes.safeName(huge + "ab.json"));
    }

    @Test
    public void theKindFollowsTheEnding() {
        assertEquals("application/json", FileTypes.mimeForName("a.json"));
        assertEquals("text/csv", FileTypes.mimeForName("a.csv"));
        assertEquals("text/plain", FileTypes.mimeForName("a.txt"));
        assertEquals("text/plain", FileTypes.mimeForName(null));
    }
}
