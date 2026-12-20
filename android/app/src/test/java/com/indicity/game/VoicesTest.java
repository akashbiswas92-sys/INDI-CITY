package com.indicity.game;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

public class VoicesTest {

    private static Voices.Info v(String name, String lang, boolean local, int quality) {
        return new Voices.Info(name, lang, local, quality);
    }

    private static final List<Voices.Info> PHONE = Voices.sorted(Arrays.asList(
            v("en-us-x-sfg-local", "en-US", true, 400),
            v("en-in-x-ena-network", "en-IN", false, 500),
            v("en-in-x-enc-local", "en-IN", true, 400),
            v("en-in-x-ene-local", "en-IN", true, 300),
            v("hi-in-x-hia-local", "hi-IN", true, 400),
            v("hi-in-x-hic-network", "hi-IN", false, 500),
            v("bn-in-x-bin-local", "bn_IN", true, 400),
            v("fr-fr-x-frc-local", "fr-FR", true, 400)));

    private static String name(int i) {
        return i < 0 ? null : PHONE.get(i).name;
    }

    @Test
    public void theExactNameWins() {
        assertEquals("hi-in-x-hic-network", name(Voices.pick(PHONE, "hi-in-x-hic-network", "en-US", null)));
        assertEquals("fr-fr-x-frc-local", name(Voices.pick(PHONE, "fr-fr-x-frc-local", "", null)));
    }

    @Test
    public void elseTheBestForTheLanguage() {
        // the same tag, works offline, sounds better
        assertEquals("hi-in-x-hia-local", name(Voices.pick(PHONE, "", "hi-IN", null)));
        assertEquals("en-in-x-enc-local", name(Voices.pick(PHONE, "no such voice", "en-IN", null)));
        assertEquals("en-in-x-enc-local", name(Voices.pick(PHONE, "", "en_in", null)));
        // the same language elsewhere
        int gb = Voices.pick(PHONE, "", "en-GB", null);
        assertTrue(PHONE.get(gb).lang.startsWith("en-") && PHONE.get(gb).local && PHONE.get(gb).quality == 400);
        assertEquals("en-us-x-sfg-local", name(Voices.pick(PHONE, "", "en-GB", "en-us-x-sfg-local")));
        // a language with no region asked for
        assertEquals("hi-in-x-hia-local", name(Voices.pick(PHONE, "", "hi", null)));
        assertEquals("bn-in-x-bin-local", name(Voices.pick(PHONE, "", "bn-IN", null)));
    }

    @Test
    public void thePhonesDefaultBreaksATie() {
        assertEquals("en-in-x-ene-local", name(Voices.pick(PHONE, "", "en-IN", "en-in-x-ene-local")));
        // but not against the language
        assertEquals("hi-in-x-hia-local", name(Voices.pick(PHONE, "", "hi-IN", "en-in-x-ene-local")));
    }

    @Test
    public void elseTheEnginesDefault() {
        assertEquals(-1, Voices.pick(PHONE, "", "ta-IN", null));
        assertEquals(-1, Voices.pick(PHONE, "", "", null));
        assertEquals(-1, Voices.pick(PHONE, null, null, null));
        assertEquals(-1, Voices.pick(Collections.emptyList(), "x", "hi-IN", null));
    }

    @Test
    public void fit() {
        assertEquals(4, Voices.fit("hi-IN", "hi-IN"));
        assertEquals(3, Voices.fit("sr-Latn-RS", "sr-RS"));
        assertEquals(2, Voices.fit("hi", "hi-IN"));
        assertEquals(2, Voices.fit("hi-IN", "hi"));
        assertEquals(1, Voices.fit("en-IN", "en-US"));
        assertEquals(0, Voices.fit("en-IN", "hi-IN"));
        assertEquals(0, Voices.fit("", "hi-IN"));
    }

    @Test
    public void thePagesListHasTheDesignsFields() throws Exception {
        JSONArray a = new JSONArray(Voices.json(PHONE, "hi-in-x-hia-local"));
        assertEquals(PHONE.size(), a.length());
        int defaults = 0;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            assertEquals(4, o.length());
            assertTrue(o.getString("name").length() > 0);
            assertTrue(o.getString("lang").matches("[a-z]{2}-[A-Z]{2}"));
            o.getBoolean("local");
            if (o.getBoolean("def")) {
                defaults++;
                assertEquals("hi-in-x-hia-local", o.getString("name"));
            }
        }
        assertEquals(1, defaults);
        JSONObject bn = a.getJSONObject(0);
        assertEquals("bn-IN", bn.getString("lang"));
        assertEquals("[]", Voices.json(Collections.emptyList(), null));
    }

    @Test
    public void aNameThatWouldBreakTextStaysData() throws Exception {
        String odd = "a\"b\\c</script>\u2028";
        JSONArray a = new JSONArray(Voices.json(List.of(v(odd, "en-IN", false, 300)), null));
        assertEquals(odd, a.getJSONObject(0).getString("name"));
        assertFalse(a.getJSONObject(0).getBoolean("local"));
    }

    @Test
    public void sortedByLanguageThenName() {
        for (int i = 1; i < PHONE.size(); i++) {
            Voices.Info a = PHONE.get(i - 1);
            Voices.Info b = PHONE.get(i);
            assertTrue(a.lang.compareTo(b.lang) < 0 || a.lang.equals(b.lang) && a.name.compareTo(b.name) < 0);
        }
        assertEquals(1, Voices.sorted(Arrays.asList(null, v("", "en", true, 1), v("x", "en", true, 1))).size());
    }
}
