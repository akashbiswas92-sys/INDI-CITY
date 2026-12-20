package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

import java.util.Arrays;
import java.util.Iterator;
import java.util.List;

public class UpdateStateTest {

    private static final List<String> STATES =
            Arrays.asList("idle", "checking", "none", "available", "downloading", "ready", "confirm", "error");

    private static UpdateInfo info() {
        return new UpdateInfo(13, "1.0.13", 123456, "a".repeat(64), "b".repeat(64), 29,
                "quote \" </script> \u2028 ok");
    }

    @Test
    public void startIsIdleAndNothingElse() throws Exception {
        JSONObject o = new JSONObject(UpdateState.START.json());
        assertEquals("idle", o.getString("state"));
        assertEquals(1, o.length());
    }

    @Test
    public void availableCarriesTheNewApp() throws Exception {
        JSONObject o = new JSONObject(UpdateState.of(UpdateState.AVAILABLE, info()).json());
        assertEquals("available", o.getString("state"));
        assertEquals(13, o.getInt("versionCode"));
        assertEquals("1.0.13", o.getString("versionName"));
        assertEquals(123456, o.getLong("size"));
        assertEquals("quote \" </script> \u2028 ok", o.getString("notes"));
        assertFalse(o.has("progress"));
        assertFalse(o.has("error"));
        assertFalse("the hashes are not the page's business", o.toString().contains("aaaa"));
    }

    @Test
    public void downloadingHasProgressFromZeroToOne() throws Exception {
        assertEquals(0.42, new JSONObject(UpdateState.downloading(info(), 0.42).json()).getDouble("progress"), 1e-9);
        assertEquals(0, new JSONObject(UpdateState.downloading(info(), -3).json()).getDouble("progress"), 0);
        assertEquals(1, new JSONObject(UpdateState.downloading(info(), 7).json()).getDouble("progress"), 0);
        assertEquals(0, new JSONObject(UpdateState.downloading(info(), Double.NaN).json()).getDouble("progress"), 0);
        assertEquals(1, new JSONObject(UpdateState.downloading(info(), Double.POSITIVE_INFINITY).json())
                .getDouble("progress"), 0);
        assertEquals(1, new JSONObject(UpdateState.of(UpdateState.READY, info()).json()).getDouble("progress"), 0);
        assertTrue(UpdateState.downloading(info(), 0.5).busy());
    }

    @Test
    public void errorHasPlainWords() throws Exception {
        JSONObject o = new JSONObject(UpdateState.error(info(), UpdateRules.WORDS_SPACE).json());
        assertEquals("error", o.getString("state"));
        assertEquals("Not enough space", o.getString("error"));
        assertEquals(13, o.getInt("versionCode"));
        JSONObject bare = new JSONObject(UpdateState.error(null, null).json());
        assertEquals(UpdateRules.WORDS_FAILED, bare.getString("error"));
        assertFalse(bare.has("versionCode"));
        assertFalse(UpdateState.error(null, "x").busy());
    }

    @Test
    public void theEventIsTheStateWithItsType() throws Exception {
        UpdateState s = UpdateState.downloading(info(), 0.25);
        JSONObject state = new JSONObject(s.json());
        JSONObject event = s.event();
        assertEquals("update", event.getString("type"));
        assertEquals(state.length() + 1, event.length());
        for (Iterator<String> k = state.keys(); k.hasNext(); ) {
            String key = k.next();
            assertEquals(String.valueOf(state.get(key)), String.valueOf(event.get(key)));
        }
    }

    @Test
    public void everyStateIsOneTheDesignNames() throws Exception {
        String[] all = {UpdateState.IDLE, UpdateState.CHECKING, UpdateState.NONE, UpdateState.AVAILABLE,
            UpdateState.DOWNLOADING, UpdateState.READY, UpdateState.CONFIRM, UpdateState.ERROR};
        assertEquals(STATES, Arrays.asList(all));
        for (String st : all) {
            JSONObject o = new JSONObject(UpdateState.of(st, info()).json());
            assertTrue(STATES.contains(o.getString("state")));
        }
        assertTrue(UpdateState.of(UpdateState.CHECKING, null).busy());
        assertTrue(UpdateState.of(UpdateState.CONFIRM, info()).busy());
        assertFalse(UpdateState.of(UpdateState.AVAILABLE, info()).busy());
        assertFalse(UpdateState.of(UpdateState.READY, info()).busy());
    }

    @Test
    public void textFromTheFileCannotBreakTheScript() {
        String js = PageEvents.script(UpdateState.of(UpdateState.AVAILABLE, info()).event().toString());
        assertFalse(js.contains("</script>\""));
        assertFalse(js.contains("\u2028"));
    }
}
