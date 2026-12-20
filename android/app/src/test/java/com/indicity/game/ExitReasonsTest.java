package com.indicity.game;

import static org.junit.Assert.assertEquals;

import android.app.ApplicationExitInfo;

import org.junit.Test;

/** Android's reasons for an ended process, by name. */
public class ExitReasonsTest {

    @Test
    public void namesMatchAndroidsNumbers() {
        assertEquals("LOW_MEMORY", ExitReasons.reasonName(ApplicationExitInfo.REASON_LOW_MEMORY));
        assertEquals("CRASH", ExitReasons.reasonName(ApplicationExitInfo.REASON_CRASH));
        assertEquals("CRASH_NATIVE", ExitReasons.reasonName(ApplicationExitInfo.REASON_CRASH_NATIVE));
        assertEquals("ANR", ExitReasons.reasonName(ApplicationExitInfo.REASON_ANR));
        assertEquals("SIGNALED", ExitReasons.reasonName(ApplicationExitInfo.REASON_SIGNALED));
        assertEquals("EXIT_SELF", ExitReasons.reasonName(ApplicationExitInfo.REASON_EXIT_SELF));
        assertEquals("EXCESSIVE_RESOURCE_USAGE", ExitReasons.reasonName(ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE));
        assertEquals("USER_REQUESTED", ExitReasons.reasonName(ApplicationExitInfo.REASON_USER_REQUESTED));
        assertEquals("USER_STOPPED", ExitReasons.reasonName(ApplicationExitInfo.REASON_USER_STOPPED));
        assertEquals("DEPENDENCY_DIED", ExitReasons.reasonName(ApplicationExitInfo.REASON_DEPENDENCY_DIED));
        assertEquals("OTHER", ExitReasons.reasonName(ApplicationExitInfo.REASON_OTHER));
        assertEquals("PERMISSION_CHANGE", ExitReasons.reasonName(ApplicationExitInfo.REASON_PERMISSION_CHANGE));
        assertEquals("INITIALIZATION_FAILURE", ExitReasons.reasonName(ApplicationExitInfo.REASON_INITIALIZATION_FAILURE));
        assertEquals("FREEZER", ExitReasons.reasonName(ApplicationExitInfo.REASON_FREEZER));
        assertEquals("PACKAGE_STATE_CHANGE", ExitReasons.reasonName(ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE));
        assertEquals("PACKAGE_UPDATED", ExitReasons.reasonName(ApplicationExitInfo.REASON_PACKAGE_UPDATED));
        assertEquals("UNKNOWN", ExitReasons.reasonName(ApplicationExitInfo.REASON_UNKNOWN));
        assertEquals("UNKNOWN", ExitReasons.reasonName(999));
    }
}
