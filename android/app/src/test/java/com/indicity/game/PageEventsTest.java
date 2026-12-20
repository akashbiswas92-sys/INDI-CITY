package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Test;

public class PageEventsTest {

    private static final String PREFIX = "window.dispatchEvent(new CustomEvent(\"indiapp\",{detail:JSON.parse(";
    private static final String SUFFIX = ")}));";

    static final String TRICKY = "quote \" apostrophe ' backslash \\ </script> \u2028 \u2029 line\nbreak \u0000 "
            + "\ud83c\udf06 ${x} `tick` \"));alert(1);//";

    @Test
    public void detailHoldsTypeAndFields() throws Exception {
        JSONObject o = PageEvents.detail("tts", "id", 7, "ev", "start", "final", true, "progress", 0.5f);
        assertEquals("tts", o.getString("type"));
        assertEquals(7, o.getInt("id"));
        assertEquals("start", o.getString("ev"));
        assertTrue(o.getBoolean("final"));
        assertEquals(0.5, o.getDouble("progress"), 1e-9);
        assertEquals(5, o.length());
    }

    @Test
    public void detailLeavesOutWhatJsonCannotHold() throws Exception {
        JSONObject o = PageEvents.detail("update", "a", null, "b", Double.NaN, "c", Float.POSITIVE_INFINITY,
                "d", 1L, "odd");
        assertEquals(2, o.length());                        // "type" and "d"
        assertEquals(1L, o.getLong("d"));
        assertEquals("", PageEvents.detail(null).getString("type"));
        assertEquals(1, PageEvents.detail("voices", (Object[]) null).length());
    }

    @Test
    public void scriptCarriesTheJsonAsOneString() throws Exception {
        String json = PageEvents.detail("listen", "id", 3, "ev", "result", "text", TRICKY, "final", false).toString();
        String js = PageEvents.script(json);
        assertTrue(js, js.startsWith(PREFIX));
        assertTrue(js, js.endsWith(SUFFIX));
        String quoted = js.substring(PREFIX.length(), js.length() - SUFFIX.length());

        // Exactly one string literal, and nothing after it.
        JSONTokener t = new JSONTokener(quoted);
        Object value = t.nextValue();
        assertTrue(value instanceof String);
        assertFalse(t.more());
        assertEquals(json, value);
        assertEquals(TRICKY, new JSONObject((String) value).getString("text"));

        // No raw line breaks of any kind, and no closing script tag.
        assertFalse(js.contains("\n"));
        assertFalse(js.contains("\r"));
        assertFalse(js.contains("\u2028"));
        assertFalse(js.contains("\u2029"));
        assertFalse(js.contains("\u0000"));
        assertFalse(js.contains("</script"));
    }

    @Test
    public void scriptEscapesTheLineSeparatorsAlsoWhenTheJsonHoldsThemRaw() throws Exception {
        // Android's own org.json leaves U+2028 / U+2029 as they are; the script must not.
        String js = PageEvents.script("{\"text\":\"a\u2028b\u2029c\"}");
        assertFalse(js.contains("\u2028"));
        assertFalse(js.contains("\u2029"));
        String quoted = js.substring(PREFIX.length(), js.length() - SUFFIX.length());
        assertEquals("{\"text\":\"a\u2028b\u2029c\"}", new JSONTokener(quoted).nextValue());
    }
}
