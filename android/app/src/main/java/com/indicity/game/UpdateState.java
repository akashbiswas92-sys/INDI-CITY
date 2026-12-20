package com.indicity.game;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * One moment of the updater, as the page sees it through updateState() and the "update" events:
 *
 *   {"state":"idle|checking|none|available|downloading|ready|confirm|error","versionCode":13,
 *    "versionName":"1.0.13","size":123456,"progress":0.42,"notes":"…","error":"plain words"}
 *
 * Immutable, so the bridge's thread may read it while the main thread makes the next one.
 * The fields about the new app are there whenever one is known; "progress" only while
 * downloading (and 1 when ready); "error" only in the state "error".
 *
 * Plain Java and org.json only: the unit tests run it on any computer.
 */
final class UpdateState {

    static final String IDLE = "idle";              // nothing known yet
    static final String CHECKING = "checking";      // asking GitHub
    static final String NONE = "none";              // this app is the newest
    static final String AVAILABLE = "available";    // a newer app is out
    static final String DOWNLOADING = "downloading";
    static final String READY = "ready";            // downloaded and checked, waiting to be handed to Android
    static final String CONFIRM = "confirm";        // Android is asking the player
    static final String ERROR = "error";

    static final UpdateState START = new UpdateState(IDLE, null, -1, "");

    final String state;
    /** The newer app, or null when none is known. */
    final UpdateInfo info;
    /** 0 to 1, or below 0 when there is none. */
    final double progress;
    /** Plain words, "" unless the state is "error". */
    final String error;

    private final String json;

    private UpdateState(String state, UpdateInfo info, double progress, String error) {
        this.state = state;
        this.info = info;
        this.progress = progress;
        this.error = error == null ? "" : error;
        this.json = build(false).toString();
    }

    static UpdateState of(String state, UpdateInfo info) {
        return new UpdateState(state, info, READY.equals(state) ? 1 : -1, "");
    }

    static UpdateState downloading(UpdateInfo info, double progress) {
        double p = Double.isNaN(progress) ? 0 : Math.max(0, Math.min(1, progress));
        return new UpdateState(DOWNLOADING, info, Math.floor(p * 1000) / 1000, "");
    }

    static UpdateState error(UpdateInfo info, String words) {
        return new UpdateState(ERROR, info, -1, words == null || words.isEmpty() ? UpdateRules.WORDS_FAILED : words);
    }

    /** True while the updater is working and a new check or install must wait. */
    boolean busy() {
        return CHECKING.equals(state) || DOWNLOADING.equals(state) || CONFIRM.equals(state);
    }

    /** The answer of updateState(). */
    String json() {
        return json;
    }

    /** The detail of the "update" event: {"type":"update", …the same fields}. */
    JSONObject event() {
        return build(true);
    }

    private JSONObject build(boolean withType) {
        JSONObject o = new JSONObject();
        try {
            if (withType) {
                o.put("type", "update");
            }
            o.put("state", state);
            if (info != null) {
                o.put("versionCode", info.versionCode);
                o.put("versionName", info.versionName);
                o.put("size", info.size);
                o.put("notes", info.notes);
            }
            if (progress >= 0) {
                o.put("progress", progress);
            }
            if (ERROR.equals(state)) {
                o.put("error", error);
            }
        } catch (JSONException ignored) {
            // cannot happen: fixed keys, finite numbers
        }
        return o;
    }
}
