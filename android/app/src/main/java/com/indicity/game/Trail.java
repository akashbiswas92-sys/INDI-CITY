package com.indicity.game;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayDeque;

/**
 * The app's own breadcrumb trail: the last {@link #MAX} things that happened (shown / hidden, the
 * game's page started / ready / gone, the model loading, answering, let go, memory every 15
 * seconds, Android's memory warnings, the way the screen is held, files picked). Kept on the
 * phone after each step, so that when Android closes the game's page, or the whole app, the next
 * start can show the 📋 error log what led to it. Only words and numbers of the app's own; never
 * what the player wrote or a file's name. Any thread.
 */
final class Trail {

    static final int MAX = 40;
    private static final String PREFS = "trail";
    private static final String KEY = "trail";

    private final SharedPreferences prefs;
    private final ArrayDeque<JSONObject> ring = new ArrayDeque<>();
    private final JSONArray before;           // the trail of the app's last run (its process ended)

    Trail(Context context) {
        prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONArray old;
        try {
            old = new JSONArray(prefs.getString(KEY, "[]"));
        } catch (JSONException e) {
            old = new JSONArray();
        }
        before = old;
    }

    /** What was kept from the app's last run (before this process started). */
    JSONArray before() {
        return before;
    }

    void add(String what) {
        add(what, null);
    }

    /** One step, with numbers (may be null). */
    void add(String what, JSONObject data) {
        JSONObject o = new JSONObject();
        try {
            o.put("t", System.currentTimeMillis());
            o.put("e", what == null ? "" : what);
            if (data != null) {
                o.put("m", data);
            }
        } catch (JSONException ignored) {
            return;
        }
        String text;
        synchronized (ring) {
            ring.addLast(o);
            while (ring.size() > MAX) {
                ring.removeFirst();
            }
            text = new JSONArray(ring).toString();
        }
        prefs.edit().putString(KEY, text).apply();
    }

    /** The trail of this run so far, oldest first. */
    JSONArray now() {
        synchronized (ring) {
            return new JSONArray(ring);
        }
    }
}
