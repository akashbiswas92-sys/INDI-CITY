package com.indicity.game;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class LangTagsTest {

    @Test
    public void writtenAlike() {
        assertEquals("hi-IN", LangTags.normalize("hi-IN"));
        assertEquals("hi-IN", LangTags.normalize("hi_IN"));
        assertEquals("hi-IN", LangTags.normalize("HI-in"));
        assertEquals("en", LangTags.normalize("en"));
        assertEquals("en-IN", LangTags.normalize(" en-IN "));
        assertEquals("es-419", LangTags.normalize("es-419"));
        assertEquals("sr-Latn-RS", LangTags.normalize("sr-latn-rs"));
    }

    @Test
    public void threeLetterCodesBecomeTwo() {
        assertEquals("hi-IN", LangTags.normalize("hin-IND"));
        assertEquals("en-US", LangTags.normalize("eng_USA"));
        assertEquals("bn-IN", LangTags.normalize("ben-IND"));
    }

    @Test
    public void theRestIsLeftOut() {
        assertEquals("en-US", LangTags.normalize("en-US-x-sfg-local"));
        assertEquals("de-DE", LangTags.normalize("de-DE-u-co-phonebk"));
        assertEquals("en-US", LangTags.normalize("en-US-POSIX"));
    }

    @Test
    public void notALanguageIsEmpty() {
        assertEquals("", LangTags.normalize(""));
        assertEquals("", LangTags.normalize(null));
        assertEquals("", LangTags.normalize("  "));
        assertEquals("", LangTags.normalize("x"));
        assertEquals("", LangTags.normalize("12-IN"));
        assertEquals("", LangTags.normalize("\"; alert(1)"));
        assertEquals("", LangTags.normalize("english"));
    }

    @Test
    public void languageAndRegion() {
        assertEquals("hi", LangTags.language("hi-IN"));
        assertEquals("hi", LangTags.language("hi"));
        assertEquals("", LangTags.language(""));
        assertEquals("IN", LangTags.region("hi-IN"));
        assertEquals("IN", LangTags.region("hi-Deva-IN"));
        assertEquals("419", LangTags.region("es-419"));
        assertEquals("", LangTags.region("hi"));
        assertEquals("", LangTags.region("sr-Latn"));
        assertEquals("", LangTags.region(""));
    }
}
