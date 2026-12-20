package com.indicity.game;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** The app picker's lists: newest first, once each, short. */
public class PickerStoreTest {

    @Test
    public void addedGoesFirstOnce() {
        List<String> dropped = new ArrayList<>();
        assertEquals(Arrays.asList("c", "a", "b"), PickerStore.added(Arrays.asList("a", "b"), "c", 5, dropped));
        assertEquals(Arrays.asList("b", "a"), PickerStore.added(Arrays.asList("a", "b"), "b", 5, dropped));
        assertEquals(0, dropped.size());
        assertEquals(Arrays.asList("d", "a"), PickerStore.added(Arrays.asList("a", "b", "c"), "d", 2, dropped));
        assertEquals(Arrays.asList("c", "b"), dropped);
        assertEquals(Arrays.asList("a"), PickerStore.added(Arrays.asList("a", "", null), null, 5, null));
    }

    @Test
    public void without() {
        assertEquals(Arrays.asList("a", "c"), PickerStore.without(Arrays.asList("a", "b", "c"), "b"));
        assertEquals(Arrays.asList("a"), PickerStore.without(Arrays.asList("a"), "x"));
        assertEquals(new ArrayList<String>(), PickerStore.without(null, "x"));
    }
}
