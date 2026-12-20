package com.indicity.game;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * What the app's own file picker ({@link FilePicker}) remembers: the folders the player let the
 * app see (Android's "choose a folder", kept with a lasting read permission), and the files picked
 * before with the phone's own picker (also with a lasting read permission, so they show again
 * without it). Only addresses Android gave the app; nothing about the files' contents.
 *
 * The list rules are plain Java ({@link #added}, {@link #without}), unit tested.
 */
final class PickerStore {

    static final String PREFS = "picker";
    private static final String KEY_FOLDERS = "folders";
    private static final String KEY_RECENT = "recent";
    /** Android lets an app keep a limited number of lasting permissions: a short list is plenty. */
    static final int MAX_FOLDERS = 12;
    static final int MAX_RECENT = 30;

    /** A file picked before with the phone's picker. */
    static final class Recent {
        final String uri;
        final String name;
        final String mime;
        final long size;
        final long at;

        Recent(String uri, String name, String mime, long size, long at) {
            this.uri = uri == null ? "" : uri;
            this.name = name == null ? "" : name;
            this.mime = mime == null ? "" : mime;
            this.size = size;
            this.at = at;
        }

        JSONObject toJson() throws JSONException {
            return new JSONObject().put("uri", uri).put("name", name).put("mime", mime).put("size", size).put("at", at);
        }

        static Recent of(JSONObject o) {
            return o == null ? null : new Recent(o.optString("uri"), o.optString("name"), o.optString("mime"),
                    o.optLong("size", -1), o.optLong("at", 0));
        }
    }

    private final SharedPreferences prefs;

    PickerStore(Context context) {
        prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ---------------------------------------------------------------- the lists (plain rules)

    /**
     * {@code list} with {@code item} first (once), at most {@code max} long.
     * @param dropped gets what fell off the end (may be null)
     */
    static List<String> added(List<String> list, String item, int max, List<String> dropped) {
        List<String> out = new ArrayList<>();
        if (item != null && !item.isEmpty()) {
            out.add(item);
        }
        if (list != null) {
            for (String s : list) {
                if (s != null && !s.isEmpty() && !out.contains(s)) {
                    out.add(s);
                }
            }
        }
        while (out.size() > Math.max(0, max)) {
            String gone = out.remove(out.size() - 1);
            if (dropped != null) {
                dropped.add(gone);
            }
        }
        return out;
    }

    /** {@code list} without {@code item}. */
    static List<String> without(List<String> list, String item) {
        List<String> out = new ArrayList<>();
        if (list != null) {
            for (String s : list) {
                if (s != null && !s.equals(item)) {
                    out.add(s);
                }
            }
        }
        return out;
    }

    // ---------------------------------------------------------------- kept on the phone

    List<String> folders() {
        List<String> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(prefs.getString(KEY_FOLDERS, "[]"));
            for (int i = 0; i < a.length(); i++) {
                String s = a.optString(i, "");
                if (!s.isEmpty()) {
                    out.add(s);
                }
            }
        } catch (JSONException e) {
            // a damaged list: start again
        }
        return out;
    }

    /** @return the folders that fell off the list (their permission can be given back) */
    List<String> addFolder(String uri) {
        List<String> dropped = new ArrayList<>();
        List<String> now = added(folders(), uri, MAX_FOLDERS, dropped);
        prefs.edit().putString(KEY_FOLDERS, new JSONArray(now).toString()).apply();
        return dropped;
    }

    void removeFolder(String uri) {
        prefs.edit().putString(KEY_FOLDERS, new JSONArray(without(folders(), uri)).toString()).apply();
    }

    List<Recent> recent() {
        List<Recent> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(prefs.getString(KEY_RECENT, "[]"));
            for (int i = 0; i < a.length(); i++) {
                Recent r = Recent.of(a.optJSONObject(i));
                if (r != null && !r.uri.isEmpty()) {
                    out.add(r);
                }
            }
        } catch (JSONException e) {
            // a damaged list: start again
        }
        return out;
    }

    /** @return the addresses that fell off the list */
    List<String> addRecent(Recent r) {
        List<Recent> old = recent();
        List<String> uris = new ArrayList<>();
        for (Recent x : old) {
            uris.add(x.uri);
        }
        List<String> dropped = new ArrayList<>();
        List<String> keep = added(uris, r.uri, MAX_RECENT, dropped);
        JSONArray a = new JSONArray();
        try {
            for (String u : keep) {
                if (u.equals(r.uri)) {
                    a.put(r.toJson());
                } else {
                    for (Recent x : old) {
                        if (x.uri.equals(u)) {
                            a.put(x.toJson());
                            break;
                        }
                    }
                }
            }
        } catch (JSONException e) {
            return dropped;
        }
        prefs.edit().putString(KEY_RECENT, a.toString()).apply();
        return dropped;
    }

    void removeRecent(String uri) {
        JSONArray a = new JSONArray();
        try {
            for (Recent x : recent()) {
                if (!x.uri.equals(uri)) {
                    a.put(x.toJson());
                }
            }
        } catch (JSONException e) {
            return;
        }
        prefs.edit().putString(KEY_RECENT, a.toString()).apply();
    }
}
