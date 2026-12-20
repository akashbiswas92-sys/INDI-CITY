package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * What the model store does with its folder when the app starts (ModelState.Tidy): a whole model
 * is never deleted only because the kept list does not name it.
 */
public class ModelTidyTest {

    private static final long DAY = 24L * 60 * 60 * 1000;
    private static final ModelState.Tidy.Fate KEEP = ModelState.Tidy.Fate.KEEP;
    private static final ModelState.Tidy.Fate DELETE = ModelState.Tidy.Fate.DELETE;
    private static final ModelState.Tidy.Fate RECOVER = ModelState.Tidy.Fate.RECOVER;

    private static ModelState.Tidy.Fate fate(String name, boolean known, Boolean magic, long age, boolean busy) {
        return ModelState.Tidy.fate(name, known, magic, age, busy);
    }

    @Test
    public void modelFilesTheListKnowsStay() {
        assertEquals(KEEP, fate("mabc1234.gguf", true, true, 0, false));
        assertEquals(KEEP, fate("mabc1234.gguf", true, null, 400 * DAY, false));
        assertEquals(KEEP, fate("index.json", false, null, 0, false));
    }

    @Test
    public void aWholeModelTheListForgotIsPutBack() {
        // the list was lost or damaged (or the app closed between saving the file and the list)
        assertEquals(RECOVER, fate("mabc1234.gguf", false, true, 0, false));
        assertEquals(RECOVER, fate("mabc1234.gguf", false, true, 400 * DAY, false));
        assertEquals(RECOVER, fate("mabc1234.gguf", false, true, 0, true));
    }

    @Test
    public void aModelFileThatCouldNotBeReadIsLeftAlone() {
        assertEquals(KEEP, fate("mabc1234.gguf", false, null, 0, false));
    }

    @Test
    public void aModelNamedFileThatIsNoModelIsDeleted() {
        // the store names a file <id>.gguf only after the whole copy was checked: this is not one
        assertEquals(DELETE, fate("mabc1234.gguf", false, false, 0, false));
    }

    @Test
    public void halfDoneCopiesAndOldDownloadsGo() {
        assertEquals(DELETE, fate("imp-3-k2j3.part", false, null, 0, false));
        assertEquals(KEEP, fate("imp-3-k2j3.part", false, null, 0, true));
        assertEquals(KEEP, fate("dl-0123456789abcdef.part", false, null, 2 * DAY, false));
        assertEquals(KEEP, fate("dl-0123456789abcdef.json", false, null, 2 * DAY, false));
        assertEquals(DELETE, fate("dl-0123456789abcdef.part", false, null, 8 * DAY, false));
        assertEquals(DELETE, fate("dl-0123456789abcdef.json", false, null, 8 * DAY, false));
        assertEquals(KEEP, fate("dl-0123456789abcdef.part", false, null, 8 * DAY, true));
        assertEquals(DELETE, fate("index.json.tmp", false, null, 0, false));
    }

    @Test
    public void filesTheStoreDidNotMakeAreLeftAlone() {
        assertEquals(KEEP, fate("My Model.gguf", false, true, 0, false));
        assertEquals(KEEP, fate("notes.txt", false, null, 0, false));
        assertEquals(KEEP, fate("ABC.gguf", false, true, 0, false));     // not an id (upper case)
        assertEquals(KEEP, fate(".gguf", false, true, 0, false));
    }

    @Test
    public void modelIds() {
        assertEquals("mabc1234", ModelState.Tidy.modelId("mabc1234.gguf"));
        assertNull(ModelState.Tidy.modelId("mabc1234.gguf.part"));
        assertNull(ModelState.Tidy.modelId("../x.gguf"));
        assertNull(ModelState.Tidy.modelId("abc.gguf"));                 // shorter than an id
        assertNull(ModelState.Tidy.modelId(null));
    }

    @Test
    public void aFoundModelGetsItsOldNameBack() {
        ModelState.Model old = new ModelState.Model("mabc1234", "Qwen3-1.7B-Q4_K_M.gguf", 100, ModelState.FROM_URL,
                "https://huggingface.co/a/b/resolve/main/Qwen3-1.7B-Q4_K_M.gguf", 1234);
        ModelState.Model m = ModelState.Tidy.recovered("mabc1234", 1_107_409_472L, 99, Arrays.asList(old));
        assertEquals("Qwen3-1.7B-Q4_K_M.gguf", m.name);
        assertEquals(1_107_409_472L, m.size);
        assertEquals(ModelState.FROM_URL, m.from);
        assertEquals(old.url, m.url);
        assertEquals(1234, m.at);
    }

    @Test
    public void aFoundModelWithoutAnOldNameIsCalledRecovered() {
        ModelState.Model m = ModelState.Tidy.recovered("mabc1234", 1_107_409_472L, 99, new ArrayList<>());
        assertEquals("Recovered model 1.0 GB", m.name);
        assertEquals(ModelState.FROM_FILE, m.from);
        assertEquals(99, m.at);
        assertEquals("Recovered model 135 MB", ModelState.Tidy.recovered("mabc1234", 141_557_760L, 0, null).name);
        assertEquals("2.5 GB", ModelState.Tidy.sizeWords(2_684_354_560L));
        assertEquals("1 MB", ModelState.Tidy.sizeWords(10));
    }

    @Test
    public void namesAreReadFromADamagedList() {
        String whole = new ModelState.Index(Arrays.asList(
                new ModelState.Model("mabc1234", "First.gguf", 10, ModelState.FROM_FILE, "", 1),
                new ModelState.Model("mdef5678", "Second.gguf", 20, ModelState.FROM_URL, "https://huggingface.co/a/b/resolve/main/s.gguf", 2)),
                "mabc1234").toJson();
        assertEquals(2, ModelState.Index.parseOrNull(whole).models.size());
        String cut = whole.substring(0, whole.length() - 3);                 // cut off before the end
        assertNull("a cut list is not a list", ModelState.Index.parseOrNull(cut));
        assertEquals(0, ModelState.Index.parse(cut).models.size());
        List<ModelState.Model> names = ModelState.Index.salvage(cut);
        assertEquals(2, names.size());
        assertEquals("First.gguf", names.get(0).name);
        assertEquals("Second.gguf", names.get(1).name);
        String broken = whole.substring(0, whole.indexOf("Second") + 3);    // cut inside the 2nd entry
        assertEquals(1, ModelState.Index.salvage(broken).size());
        assertEquals(0, ModelState.Index.salvage("not json { at all }").size());
        assertEquals(0, ModelState.Index.salvage(null).size());
        assertNull(ModelState.Index.parseOrNull(""));
        assertNull(ModelState.Index.parseOrNull("  "));
    }

    @Test
    public void theListBeingSavedIsUsedWhenTheFileIsDamaged() {
        String older = new ModelState.Index(Arrays.asList(
                new ModelState.Model("mabc1234", "First.gguf", 10, ModelState.FROM_FILE, "", 1)), "mabc1234").toJson();
        String newer = new ModelState.Index(Arrays.asList(
                new ModelState.Model("mabc1234", "First.gguf", 10, ModelState.FROM_FILE, "", 1),
                new ModelState.Model("mdef5678", "Second.gguf", 20, ModelState.FROM_FILE, "", 2)), "mdef5678").toJson();
        assertEquals("the file first", 1, ModelState.Index.pick(older, newer).models.size());
        assertEquals("a damaged file: the copy being saved", 2, ModelState.Index.pick("{\"models\":[{\"id\"", newer).models.size());
        assertEquals("mdef5678", ModelState.Index.pick(null, newer).active);
        assertNull(ModelState.Index.pick(null, null));
        assertNull(ModelState.Index.pick("garbage", ""));
        List<ModelState.Model> names = ModelState.Index.remembered(older.substring(0, older.length() - 2), newer);
        assertEquals(2, names.size());
        assertEquals("Second.gguf", names.get(1).name);
    }

    @Test
    public void anEmptyListWithModelFilesLosesNoModel() {
        // the case that used to delete every model: the list was empty or unreadable at the start
        ModelState.Index index = ModelState.Index.EMPTY;
        String[] files = {"mabc1234.gguf", "mdef5678.gguf", "imp-1-x.part", "index.json"};
        for (String f : files) {
            String id = ModelState.Tidy.modelId(f);
            ModelState.Tidy.Fate fate = ModelState.Tidy.fate(f, id != null && index.find(id) != null, id != null ? Boolean.TRUE : null, 0, false);
            if (fate == RECOVER) {
                index = index.plus(ModelState.Tidy.recovered(id, 5, 0, null));
            }
            assertTrue(f, id == null || fate == RECOVER);
        }
        assertEquals(2, index.models.size());
        assertEquals("the first one found is the active one", "mabc1234", index.active);
    }
}
