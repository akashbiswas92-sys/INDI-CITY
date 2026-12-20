package com.indicity.game;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * What the model store knows, as plain values, and the JSON the page reads from
 * {@code IndiApp.llmState()}:
 *
 * <pre>
 * {"models":[{"id","name","size","from":"file"|"url","url"?,"at"}], "active":"id"|"", "loaded":"id"|"",
 *  "loading":bool, "how":"CPU, 6 cores"|"", "busy":bool,
 *  "task":null|{"kind":"import"|"download","name","done","total","state":"running"|"error","error"?},
 *  "free":bytes, "used":bytes, "speed":null|{timings}, "loadError"?:"plain words"}
 * </pre>
 *
 * Plain Java with org.json only: the unit tests run it on any computer.
 */
final class ModelState {

    static final String FROM_FILE = "file";
    static final String FROM_URL = "url";
    static final String KIND_IMPORT = "import";
    static final String KIND_DOWNLOAD = "download";
    static final String RUNNING = "running";
    static final String ERROR = "error";

    private ModelState() {
    }

    /** One model on the phone. Its file is models/&lt;id&gt;.gguf. */
    static final class Model {
        final String id;
        final String name;
        final long size;
        final String from;
        final String url;       // "" for a file from the phone
        final long at;          // when it was added (wall clock, ms)

        Model(String id, String name, long size, String from, String url, long at) {
            this.id = id;
            this.name = name;
            this.size = size;
            this.from = from;
            this.url = url == null ? "" : url;
            this.at = at;
        }

        Model withSize(long newSize) {
            return new Model(id, name, newSize, from, url, at);
        }

        JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("id", id);
                o.put("name", name);
                o.put("size", size);
                o.put("from", from);
                if (FROM_URL.equals(from)) {
                    o.put("url", url);
                }
                o.put("at", at);
            } catch (JSONException ignored) {
                // cannot happen: the keys are fixed and the numbers whole
            }
            return o;
        }

        /** A model from the kept list, or null when the entry is broken (it is then dropped). */
        static Model fromJson(JSONObject o) {
            if (o == null) {
                return null;
            }
            String id = o.optString("id", "");
            String from = o.optString("from", "");
            long size = o.optLong("size", -1);
            if (!ModelRules.validId(id) || size < 0
                    || !(FROM_FILE.equals(from) || FROM_URL.equals(from))) {
                return null;
            }
            String url = FROM_URL.equals(from) ? o.optString("url", "") : "";
            return new Model(id, ModelRules.cleanName(o.optString("name", "")), size, from, url,
                    Math.max(0, o.optLong("at", 0)));
        }
    }

    /** The import or download that runs now, or the last one that failed. */
    static final class Task {
        final String kind;
        final String name;
        final long done;
        final long total;       // 0 when not known
        final String state;
        final String error;     // "" unless state is "error"

        private Task(String kind, String name, long done, long total, String state, String error) {
            this.kind = kind;
            this.name = name;
            this.done = Math.max(0, done);
            this.total = Math.max(0, total);
            this.state = state;
            this.error = error == null ? "" : error;
        }

        static Task running(String kind, String name, long done, long total) {
            return new Task(kind, name, done, total, RUNNING, "");
        }

        static Task failed(String kind, String name, String words) {
            return new Task(kind, name, 0, 0, ERROR, words == null || words.isEmpty() ? ModelRules.WORDS_WRITE : words);
        }

        Task at(long newDone, long newTotal) {
            return new Task(kind, name, newDone, newTotal, state, error);
        }

        Task named(String newName) {
            return new Task(kind, newName, done, total, state, error);
        }

        boolean isRunning() {
            return RUNNING.equals(state);
        }

        /** Whole per cent, -1 when the size is not known. */
        int percent() {
            if (total <= 0) {
                return -1;
            }
            return (int) Math.max(0, Math.min(100, done * 100 / total));
        }

        JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("kind", kind);
                o.put("name", name);
                o.put("done", done);
                o.put("total", total);
                o.put("state", state);
                if (ERROR.equals(state)) {
                    o.put("error", error);
                }
            } catch (JSONException ignored) {
                // cannot happen
            }
            return o;
        }
    }

    /** The kept list: models/index.json. */
    static final class Index {
        final List<Model> models;
        final String active;

        Index(List<Model> models, String active) {
            this.models = Collections.unmodifiableList(new ArrayList<>(models));
            String a = active == null ? "" : active;
            this.active = find(this.models, a) != null ? a : "";
        }

        static final Index EMPTY = new Index(new ArrayList<>(), "");

        /** Reads the kept list; anything broken in it is left out (never throws). */
        static Index parse(String text) {
            if (text == null || text.isEmpty()) {
                return EMPTY;
            }
            try {
                JSONObject o = new JSONObject(text);
                JSONArray list = o.optJSONArray("models");
                List<Model> models = new ArrayList<>();
                for (int i = 0; list != null && i < list.length(); i++) {
                    Model m = Model.fromJson(list.optJSONObject(i));
                    if (m != null && find(models, m.id) == null) {
                        models.add(m);
                    }
                }
                return new Index(models, o.optString("active", ""));
            } catch (JSONException e) {
                return EMPTY;
            }
        }

        String toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("v", 1);
                o.put("active", active);
                o.put("models", modelsJson(models));
            } catch (JSONException ignored) {
                // cannot happen
            }
            return o.toString();
        }

        Model find(String id) {
            return find(models, id);
        }

        /** A new list with {@code m} added; it becomes the active one when none was. */
        Index plus(Model m) {
            List<Model> next = new ArrayList<>(models);
            next.add(m);
            return new Index(next, active.isEmpty() ? m.id : active);
        }

        /** A new list without {@code id}; if it was the active one, the first of the rest is. */
        Index minus(String id) {
            List<Model> next = new ArrayList<>();
            for (Model m : models) {
                if (!m.id.equals(id)) {
                    next.add(m);
                }
            }
            String a = active.equals(id) ? (next.isEmpty() ? "" : next.get(0).id) : active;
            return new Index(next, a);
        }

        Index using(String id) {
            return find(id) == null ? this : new Index(models, id);
        }

        Index replacing(List<Model> newModels) {
            return new Index(newModels, active);
        }

        Model withUrl(String url) {
            for (Model m : models) {
                if (FROM_URL.equals(m.from) && m.url.equals(url)) {
                    return m;
                }
            }
            return null;
        }

        private static Model find(List<Model> models, String id) {
            for (Model m : models) {
                if (m.id.equals(id)) {
                    return m;
                }
            }
            return null;
        }
    }

    /** What the engine side adds to the state. */
    static final class Engine {
        final String loaded;
        final boolean loading;
        final String how;
        final boolean busy;
        final String speed;       // timings JSON text, or "" before the first answer
        final String loadError;   // "" when the last load worked

        Engine(String loaded, boolean loading, String how, boolean busy, String speed, String loadError) {
            this.loaded = loaded == null ? "" : loaded;
            this.loading = loading;
            this.how = how == null ? "" : how;
            this.busy = busy;
            this.speed = speed == null ? "" : speed;
            this.loadError = loadError == null ? "" : loadError;
        }

        static final Engine IDLE = new Engine("", false, "", false, "", "");
    }

    /** The JSON of {@code IndiApp.llmState()}. */
    static String json(Index index, Task task, Engine engine, long free, long used) {
        Engine e = engine == null ? Engine.IDLE : engine;
        JSONObject o = new JSONObject();
        try {
            o.put("models", modelsJson(index.models));
            o.put("active", index.active);
            o.put("loaded", index.find(e.loaded) != null ? e.loaded : "");
            o.put("loading", e.loading);
            o.put("how", e.how);
            o.put("busy", e.busy);
            o.put("task", task == null ? JSONObject.NULL : task.toJson());
            o.put("free", Math.max(0, free));
            o.put("used", Math.max(0, used));
            o.put("speed", speedJson(e.speed));
            if (!e.loadError.isEmpty()) {
                o.put("loadError", e.loadError);
            }
        } catch (JSONException ignored) {
            // cannot happen: the keys are fixed and the numbers whole
        }
        return o.toString();
    }

    /** The timings the engine gave, as an object; JSON null when there are none or they are broken. */
    static Object speedJson(String timings) {
        if (timings == null || timings.isEmpty()) {
            return JSONObject.NULL;
        }
        try {
            return new JSONObject(timings);
        } catch (JSONException e) {
            return JSONObject.NULL;
        }
    }

    private static JSONArray modelsJson(List<Model> models) {
        JSONArray a = new JSONArray();
        for (Model m : models) {
            a.put(m.toJson());
        }
        return a;
    }
}
