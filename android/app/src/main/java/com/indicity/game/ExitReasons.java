package com.indicity.game;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.List;

/**
 * Why the app's processes ended before this start, as Android itself recorded it (Android 11 and
 * newer: ActivityManager.getHistoricalProcessExitReasons): low memory, a crash, a native crash,
 * "not responding", stopped by the player, updated… with the memory the process held then. Each
 * ending is told once (the newest one seen is kept). {@link #reasonName} is plain Java, unit tested.
 */
final class ExitReasons {

    private static final String PREFS = "exits";
    private static final String KEY_SEEN = "seen";
    private static final int MAX = 5;
    private static final long FIRST_LOOK_MS = 24L * 60 * 60 * 1000;

    private ExitReasons() {
    }

    /** The plain name of an ApplicationExitInfo reason. */
    static String reasonName(int reason) {
        switch (reason) {
            case 3:  return "LOW_MEMORY";               // ApplicationExitInfo.REASON_LOW_MEMORY
            case 4:  return "CRASH";
            case 5:  return "CRASH_NATIVE";
            case 6:  return "ANR";
            case 7:  return "INITIALIZATION_FAILURE";
            case 8:  return "PERMISSION_CHANGE";
            case 9:  return "EXCESSIVE_RESOURCE_USAGE";
            case 10: return "USER_REQUESTED";
            case 11: return "USER_STOPPED";
            case 12: return "DEPENDENCY_DIED";
            case 13: return "OTHER";
            case 14: return "FREEZER";
            case 15: return "PACKAGE_STATE_CHANGE";
            case 16: return "PACKAGE_UPDATED";
            case 1:  return "EXIT_SELF";
            case 2:  return "SIGNALED";
            default: return "UNKNOWN";
        }
    }

    /** The process endings Android recorded since the last start (newest first; [] before Android 11). */
    static JSONArray sinceLastTime(Context context) {
        JSONArray out = new JSONArray();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            return out;
        }
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long seen = prefs.getLong(KEY_SEEN, 0);
        long newest = seen;
        try {
            ActivityManager am = context.getSystemService(ActivityManager.class);
            if (am == null) {
                return out;
            }
            List<ApplicationExitInfo> list = am.getHistoricalProcessExitReasons(context.getPackageName(), 0, MAX);
            for (ApplicationExitInfo x : list) {
                if (x.getTimestamp() <= seen || seen == 0 && x.getTimestamp() < System.currentTimeMillis() - FIRST_LOOK_MS) {
                    continue;               // told before, or (the first time) too old to matter
                }
                newest = Math.max(newest, x.getTimestamp());
                JSONObject o = new JSONObject();
                o.put("t", x.getTimestamp());
                o.put("process", x.getProcessName() == null ? "" : x.getProcessName());
                o.put("reason", reasonName(x.getReason()));
                o.put("status", x.getStatus());
                o.put("importance", x.getImportance());
                o.put("pssMb", x.getPss() / 1024);
                o.put("rssMb", x.getRss() / 1024);
                String d = x.getDescription();
                o.put("description", d == null ? "" : d.length() > 200 ? d.substring(0, 200) : d);
                out.put(o);
            }
        } catch (RuntimeException | JSONException e) {
            Log.w(MainActivity.TAG, "the exit reasons could not be read", e);
        }
        if (newest > seen) {
            prefs.edit().putLong(KEY_SEEN, newest).apply();
        }
        return out;
    }

}
