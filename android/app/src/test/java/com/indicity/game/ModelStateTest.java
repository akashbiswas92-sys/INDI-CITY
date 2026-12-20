package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.util.Arrays;
import java.util.Collections;

/** The kept list of models and the JSON of llmState(). */
public class ModelStateTest {

    private static final ModelState.Model A = new ModelState.Model("m1aaaa", "a.gguf", 100, "file", "", 5);
    private static final ModelState.Model B = new ModelState.Model("m2bbbb", "b.gguf", 200, "url",
            "https://huggingface.co/x/y/resolve/main/b.gguf", 6);

    @Test
    public void stateHasTheDesignsFieldsAndKinds() throws Exception {
        ModelState.Index index = new ModelState.Index(Arrays.asList(A, B), "m2bbbb");
        ModelState.Task task = ModelState.Task.running("download", "c.gguf", 42, 100);
        ModelState.Engine engine = new ModelState.Engine("m2bbbb", false, "CPU, 6 cores", true,
                "{\"prompt_n\":10,\"predicted_per_second\":12.5}", "");
        JSONObject o = new JSONObject(ModelState.json(index, task, engine, 5_000_000_000L, 300));

        JSONArray models = o.getJSONArray("models");
        assertEquals(2, models.length());
        JSONObject a = models.getJSONObject(0);
        assertEquals("m1aaaa", a.getString("id"));
        assertEquals("a.gguf", a.getString("name"));
        assertEquals(100, a.getLong("size"));
        assertEquals("file", a.getString("from"));
        assertFalse("a file has no link", a.has("url"));
        assertEquals(5, a.getLong("at"));
        JSONObject b = models.getJSONObject(1);
        assertEquals("url", b.getString("from"));
        assertEquals("https://huggingface.co/x/y/resolve/main/b.gguf", b.getString("url"));

        assertEquals("m2bbbb", o.getString("active"));
        assertEquals("m2bbbb", o.getString("loaded"));
        assertFalse(o.getBoolean("loading"));
        assertEquals("CPU, 6 cores", o.getString("how"));
        assertTrue(o.getBoolean("busy"));
        JSONObject t = o.getJSONObject("task");
        assertEquals("download", t.getString("kind"));
        assertEquals("c.gguf", t.getString("name"));
        assertEquals(42, t.getLong("done"));
        assertEquals(100, t.getLong("total"));
        assertEquals("running", t.getString("state"));
        assertFalse(t.has("error"));
        assertEquals(5_000_000_000L, o.getLong("free"));
        assertEquals(300, o.getLong("used"));
        assertEquals(12.5, o.getJSONObject("speed").getDouble("predicted_per_second"), 0);
        assertFalse(o.has("loadError"));
        assertEquals(10, o.length());
    }

    @Test
    public void emptyState() throws Exception {
        JSONObject o = new JSONObject(ModelState.json(ModelState.Index.EMPTY, null, null, -1, -1));
        assertEquals(0, o.getJSONArray("models").length());
        assertEquals("", o.getString("active"));
        assertEquals("", o.getString("loaded"));
        assertEquals("", o.getString("how"));
        assertTrue(o.isNull("task"));
        assertTrue(o.isNull("speed"));
        assertEquals(0, o.getLong("free"));
        assertEquals(0, o.getLong("used"));
        // the same fields as the bridge's stand-in answer
        JSONObject none = new JSONObject(Bridge.LLM_NONE);
        assertEquals(none.length(), o.length());
        for (java.util.Iterator<String> it = none.keys(); it.hasNext(); ) {
            String k = it.next();
            assertTrue(k, o.has(k));
        }
    }

    @Test
    public void aFailedTaskSaysWhyAndLoadErrorsShow() throws Exception {
        ModelState.Task t = ModelState.Task.failed("import", "x.gguf", ModelRules.WORDS_NOT_GGUF);
        ModelState.Engine e = new ModelState.Engine("gone1234", false, "", false, "not json", "Not enough memory for this model");
        JSONObject o = new JSONObject(ModelState.json(new ModelState.Index(Collections.singletonList(A), ""), t, e, 1, 2));
        assertEquals("error", o.getJSONObject("task").getString("state"));
        assertEquals(ModelRules.WORDS_NOT_GGUF, o.getJSONObject("task").getString("error"));
        assertEquals("a model that is not on the list is not loaded", "", o.getString("loaded"));
        assertTrue("broken timings are left out", o.isNull("speed"));
        assertEquals("Not enough memory for this model", o.getString("loadError"));
        assertEquals("an error always has words", ModelRules.WORDS_WRITE,
                ModelState.Task.failed("import", "x", "").error);
    }

    @Test
    public void taskPercent() {
        assertEquals(42, ModelState.Task.running("download", "x", 42, 100).percent());
        assertEquals(-1, ModelState.Task.running("download", "x", 42, 0).percent());
        assertEquals(100, ModelState.Task.running("download", "x", 200, 100).percent());
        ModelState.Task t = ModelState.Task.running("import", "model.gguf", 0, 0).named("real.gguf").at(5, 10);
        assertEquals("real.gguf", t.name);
        assertEquals(50, t.percent());
        assertTrue(t.isRunning());
    }

    @Test
    public void theKeptListSurvivesARoundTrip() {
        ModelState.Index index = new ModelState.Index(Arrays.asList(A, B), "m1aaaa");
        ModelState.Index back = ModelState.Index.parse(index.toJson());
        assertEquals(index.toJson(), back.toJson());
        assertEquals("m1aaaa", back.active);
        assertEquals(2, back.models.size());
        assertEquals(B.url, back.find("m2bbbb").url);
    }

    @Test
    public void aBrokenListLosesOnlyWhatIsBroken() {
        assertSame(ModelState.Index.EMPTY, ModelState.Index.parse(null));
        assertSame(ModelState.Index.EMPTY, ModelState.Index.parse("{nope"));
        ModelState.Index i = ModelState.Index.parse("{\"active\":\"zzzz9999\",\"models\":["
                + "{\"id\":\"../../x\",\"name\":\"a\",\"size\":1,\"from\":\"file\"},"
                + "{\"id\":\"good1234\",\"name\":\"<b>bold</b>.gguf\",\"size\":1,\"from\":\"file\",\"at\":3},"
                + "{\"id\":\"good1234\",\"name\":\"twice\",\"size\":1,\"from\":\"file\"},"
                + "{\"id\":\"nosize12\",\"name\":\"a\",\"from\":\"file\"},"
                + "{\"id\":\"badfrom1\",\"name\":\"a\",\"size\":1,\"from\":\"web\"},"
                + "\"not an object\"]}");
        assertEquals(1, i.models.size());
        assertEquals("good1234", i.models.get(0).id);
        assertEquals("_b_bold__b_.gguf", i.models.get(0).name);
        assertEquals("an active model that is not there is none", "", i.active);
    }

    @Test
    public void addingRemovingUsing() {
        ModelState.Index i = ModelState.Index.EMPTY.plus(A);
        assertEquals("the first model becomes the active one", "m1aaaa", i.active);
        i = i.plus(B);
        assertEquals("a later one does not take over", "m1aaaa", i.active);
        assertEquals("m2bbbb", i.using("m2bbbb").active);
        assertEquals("m1aaaa", i.using("nothere1").active);
        assertEquals(B, i.withUrl(B.url));
        assertNull(i.withUrl("https://huggingface.co/other.gguf"));
        ModelState.Index after = i.minus("m1aaaa");
        assertEquals("removing the active one makes the first of the rest active", "m2bbbb", after.active);
        assertEquals("", after.minus("m2bbbb").active);
        assertEquals("m1aaaa", i.minus("m2bbbb").active);
        assertEquals(300, i.find("m1aaaa").withSize(300).size);
    }
}
