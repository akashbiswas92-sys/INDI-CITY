package com.indicity.game;

import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Sends news from the app to the game's page:
 *
 *   window.dispatchEvent(new CustomEvent("indiapp", {detail: &lt;JSON&gt;}))
 *
 * Safe to call from any thread. An event is dropped without a sound when there is no page, or when
 * the page in the view is not the game.
 *
 * The JSON is always written by org.json, never glued together from text, and it reaches the page
 * as one quoted string, so nothing a page (or a voice engine, or a web server) hands us can break
 * out of the script.
 */
final class PageEvents {

    /** The view that shows the game right now. Asked on the main thread only. */
    interface Page {
        /** The current view, or null when there is none (start, rebuild, the app's own screens). */
        WebView webView();

        /** True when the page in the view is the game (or, in debug builds, the bundled test page). */
        boolean allowed();
    }

    private final Page page;
    private final Handler main = new Handler(Looper.getMainLooper());

    PageEvents(Page page) {
        this.page = page;
    }

    /**
     * Sends one event. {@code detail} must hold a "type" ("update", "voices", "tts", "listen").
     * Events sent from one thread reach the page in the order they were sent.
     */
    void send(JSONObject detail) {
        if (detail == null) {
            return;
        }
        final String js = script(detail.toString());
        main.post(() -> {
            WebView view = page.webView();
            if (view != null && page.allowed()) {
                view.evaluateJavascript(js, null);
            }
        });
    }

    /** Short form of {@link #send(JSONObject)}: {@code send("tts", "id", 7, "ev", "start")}. */
    void send(String type, Object... keysAndValues) {
        send(detail(type, keysAndValues));
    }

    /**
     * Builds {"type": type, key: value, …}. Values may be String, Boolean, Integer, Long, Double,
     * JSONObject or JSONArray. A null value, or a number that is not finite, is left out.
     */
    static JSONObject detail(String type, Object... keysAndValues) {
        JSONObject o = new JSONObject();
        try {
            o.put("type", type == null ? "" : type);
            for (int i = 0; keysAndValues != null && i + 1 < keysAndValues.length; i += 2) {
                Object key = keysAndValues[i];
                Object value = keysAndValues[i + 1];
                if (!(key instanceof String) || value == null) {
                    continue;
                }
                if (value instanceof Float) {
                    value = ((Float) value).doubleValue();
                }
                if (value instanceof Double && (((Double) value).isNaN() || ((Double) value).isInfinite())) {
                    continue;
                }
                o.put((String) key, value);
            }
        } catch (JSONException ignored) {
            // only for a null key or a number that is not finite: both are filtered out above
        }
        return o;
    }

    /**
     * The script for one event. {@code json} is the text of a JSON object made by org.json.
     *
     * The JSON travels as ONE quoted string that the page reads with JSON.parse, so the script
     * holds nothing but a string: whatever the text says, it stays data. The two line-break signs
     * that old engines do not accept inside a string are written as escapes as well.
     */
    static String script(String json) {
        String quoted = JSONObject.quote(json).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        return "window.dispatchEvent(new CustomEvent(\"indiapp\",{detail:JSON.parse(" + quoted + ")}));";
    }
}
