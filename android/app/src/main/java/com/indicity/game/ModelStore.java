package com.indicity.game;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.SystemClock;
import android.os.storage.StorageManager;
import android.provider.OpenableColumns;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * The models on this phone: files in the app's private folder (files/models/&lt;id&gt;.gguf), the
 * kept list (files/models/index.json), and the one import or download that may run at a time.
 *
 * One store per process (the work goes on while {@link ModelService} keeps the process alive, also
 * after the game's screen was closed; the caller starts that service when a task begins). Its methods may be called from any thread; the copying runs
 * on the store's own worker thread. Listeners hear about every change (progress at most four times
 * a second) on whatever thread made it.
 *
 * Nothing from the page reaches a path: ids are checked ({@link ModelRules#validId}), file names
 * are made here, the download address must pass {@link ModelRules#downloadUrl}.
 */
final class ModelStore {

    private static final String TAG = MainActivity.TAG;
    private static final String DIR = "models";
    private static final String INDEX = ModelState.Tidy.INDEX;
    private static final String IMPORT_PREFIX = ModelState.Tidy.IMPORT_PREFIX;
    private static final String PART = ModelState.Tidy.PART;
    private static final String META = ModelState.Tidy.META;
    /** A download that was cut off is tried again by itself this often, waiting this long between. */
    private static final long[] RETRY_WAIT_MS = {2_000, 5_000, 15_000};

    private static ModelStore instance;

    /** The process's store. */
    static synchronized ModelStore get(Context context) {
        if (instance == null) {
            instance = new ModelStore(context.getApplicationContext());
        }
        return instance;
    }

    /** A copy of the store's state at one moment. */
    static final class Snapshot {
        final ModelState.Index index;
        final ModelState.Task task;

        Snapshot(ModelState.Index index, ModelState.Task task) {
            this.index = index;
            this.task = task;
        }
    }

    // No Context is kept (the store lives as long as the process): only what it needs of it.
    private final File filesDir;
    private final File dir;
    private final ContentResolver resolver;
    private final StorageManager storage;
    private final SecureRandom random = new SecureRandom();
    private final CopyOnWriteArrayList<Runnable> listeners = new CopyOnWriteArrayList<>();
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "models");
        t.setDaemon(true);
        return t;
    });

    // guarded by this
    private ModelState.Index index;
    /** What could be read of the kept list at the start (for the names of models found again); null after tidy. */
    private List<ModelState.Model> remembered;
    /** The kept list was missing or damaged at the start: tidy saves it again. */
    private boolean rewriteIndex;
    private ModelState.Task task;
    private ModelDownload running;
    private int job;
    private long lastNews;

    private ModelStore(Context app) {
        this.filesDir = app.getFilesDir();
        this.dir = new File(filesDir, DIR);
        this.resolver = app.getContentResolver();
        this.storage = app.getSystemService(StorageManager.class);
        this.index = readIndex();
        work(this::tidy);
    }

    // ================================================================ reading (any thread)

    synchronized Snapshot snapshot() {
        return new Snapshot(index, task);
    }

    synchronized ModelState.Task task() {
        return task;
    }

    /** The active model, or null. */
    synchronized ModelState.Model active() {
        return index.find(index.active);
    }

    /** The file of a model. */
    File fileOf(ModelState.Model m) {
        return new File(dir, m.id + ".gguf");
    }

    /** Free room for models, as the phone reports it (quick; the checks before a copy ask Android more). */
    long free() {
        long f = dir.isDirectory() ? dir.getUsableSpace() : filesDir.getUsableSpace();
        return Math.max(0, f);
    }

    /** What the models (and half-done downloads) take on the phone. */
    long used() {
        File[] files = dir.listFiles();
        long sum = 0;
        if (files != null) {
            for (File f : files) {
                if (f.isFile()) {
                    sum += f.length();
                }
            }
        }
        return sum;
    }

    void addListener(Runnable r) {
        listeners.addIfAbsent(r);
    }

    void removeListener(Runnable r) {
        listeners.remove(r);
    }

    // ================================================================ commands (any thread)

    /** Sets the model the engine uses. */
    void use(String id) {
        synchronized (this) {
            if (!ModelRules.validId(id) || index.find(id) == null || id.equals(index.active)) {
                return;
            }
            setIndex(index.using(id));
        }
        changed();
    }

    /**
     * Takes a model off the list (the active one becomes the first of the rest). The file is
     * deleted by {@link #deleteFile}, once the engine has let go of it.
     *
     * @return the model, or null when there is none with that id
     */
    ModelState.Model forget(String id) {
        ModelState.Model m;
        synchronized (this) {
            m = ModelRules.validId(id) ? index.find(id) : null;
            if (m == null) {
                return null;
            }
            setIndex(index.minus(id));
        }
        changed();
        return m;
    }

    /** Deletes the file of a model that was taken off the list. */
    void deleteFile(ModelState.Model m) {
        ModelDownload.deleteFile(fileOf(m));
        changed();
    }

    /**
     * Starts a download (the page's link). Refusals show as a task with the player's words.
     *
     * @return true when it started: the caller then starts {@link ModelService}
     */
    boolean download(String pasted) {
        String url;
        try {
            url = ModelRules.downloadUrl(pasted);
        } catch (ModelRules.Refused e) {
            refuse(ModelState.KIND_DOWNLOAD, ModelRules.nameFromUrl(String.valueOf(pasted)), e.words);
            return false;
        }
        String name = ModelRules.nameFromUrl(url);
        final int id;
        final ModelDownload d = new ModelDownload();
        synchronized (this) {
            if (task != null && task.isRunning()) {
                return false;                   // one at a time: the running one goes on
            }
            ModelState.Model have = index.withUrl(url);
            if (have != null && fileOf(have).isFile()) {
                task = ModelState.Task.failed(ModelState.KIND_DOWNLOAD, name, ModelRules.WORDS_ALREADY);
                setIndex(index.using(have.id));
                id = -1;
            } else {
                id = startTask(ModelState.Task.running(ModelState.KIND_DOWNLOAD, name, 0, 0), d);
            }
        }
        changed();
        if (id < 0) {
            return false;
        }
        work(() -> runDownload(id, d, url, name));
        return true;
    }

    /**
     * Starts copying a file the player picked.
     *
     * @return true when it started: the caller then starts {@link ModelService}
     */
    boolean importFrom(Uri uri) {
        if (uri == null) {
            return false;
        }
        final int id;
        final ModelDownload d = new ModelDownload();
        synchronized (this) {
            if (task != null && task.isRunning()) {
                return false;
            }
            id = startTask(ModelState.Task.running(ModelState.KIND_IMPORT, "model.gguf", 0, 0), d);
        }
        changed();
        work(() -> runImport(id, d, uri));
        return true;
    }

    /**
     * The player cancelled: the running task stops and its half-done file is deleted; a failed
     * one is cleared from the state.
     */
    void cancelTask() {
        ModelDownload d;
        synchronized (this) {
            if (task == null) {
                return;
            }
            d = task.isRunning() ? running : null;
            job++;                              // the worker's results count for nothing now
            running = null;
            task = null;
        }
        if (d != null) {
            d.cancel();
        }
        changed();
    }

    /**
     * Android stops the work (the service's time is up): the task ends with {@code words}, and a
     * download's half-done file is kept so that the same link goes on from there.
     */
    void interruptTask(String words) {
        ModelDownload d;
        synchronized (this) {
            if (task == null || !task.isRunning()) {
                return;
            }
            d = running;
            job++;
            running = null;
            task = ModelState.Task.failed(task.kind, task.name, words);
        }
        if (d != null) {
            d.interrupt();
        }
        changed();
    }

    // ================================================================ the worker thread

    private void runDownload(int id, ModelDownload d, String url, String name) {
        String key = ModelRules.partKey(url);
        File part = new File(dir, key + PART);
        File meta = new File(dir, key + META);
        String words = null;
        long size = -1;
        if (!dir.isDirectory() && !dir.mkdirs()) {
            words = ModelRules.WORDS_WRITE;
        }
        for (int attempt = 0; words == null && size < 0; attempt++) {
            try {
                size = d.download(url, part, meta, ModelDownload.HTTP, this::room,
                        (done, total) -> progress(id, done, total));
            } catch (ModelDownload.Stop e) {
                words = e.words;
                boolean forNow = ModelRules.WORDS_HF_BUSY.equals(words) || ModelRules.WORDS_HF_DOWN.equals(words);
                if (!forNow) {                      // Hugging Face busy or down: keep it to go on later
                    ModelDownload.deleteFile(part);
                    ModelDownload.deleteFile(meta);
                }
            } catch (IOException | RuntimeException e) {
                if (d.isCancelled()) {
                    break;
                }
                Log.i(TAG, "model download cut off: " + e);
                if (attempt >= RETRY_WAIT_MS.length || !pause(d, RETRY_WAIT_MS[attempt])) {
                    words = e instanceof IOException && ModelDownload.noSpace((IOException) e)
                            ? ModelRules.WORDS_SPACE : ModelRules.WORDS_STOPPED;
                }
            }
        }
        if (d.isCancelled()) {
            if (!d.keepsPart()) {
                ModelDownload.deleteFile(part);     // the player said stop: the half file is of no use
                ModelDownload.deleteFile(meta);
            }
            return;
        }
        if (words != null) {
            fail(id, words);
            return;
        }
        ModelState.Model m = new ModelState.Model(newId(), name, size, ModelState.FROM_URL, url,
                System.currentTimeMillis());
        if (!part.renameTo(fileOf(m))) {
            fail(id, ModelRules.WORDS_WRITE);
            return;
        }
        ModelDownload.deleteFile(meta);
        add(id, m);
    }

    private void runImport(int id, ModelDownload d, Uri uri) {
        ContentResolver cr = resolver;
        String name = "model.gguf";
        long size = -1;
        try (Cursor c = cr.query(uri, new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE},
                null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                int s = c.getColumnIndex(OpenableColumns.SIZE);
                if (n >= 0 && !c.isNull(n)) {
                    name = ModelRules.cleanName(c.getString(n));
                }
                if (s >= 0 && !c.isNull(s)) {
                    size = c.getLong(s);
                }
            }
        } catch (RuntimeException e) {
            Log.i(TAG, "picked file: no name or size: " + e);
        }
        final String shown = name;
        final long total = size > 0 ? size : 0;
        synchronized (this) {
            if (id != job) {
                return;
            }
            task = task.named(shown).at(0, total);
        }
        changed();
        String words = null;
        File part = new File(dir, IMPORT_PREFIX + id + "-" + Long.toString(System.nanoTime(), 36) + PART);
        if (ModelRules.isSplit(name)) {
            words = ModelRules.WORDS_SPLIT;
        } else if (size > ModelRules.MAX_MODEL_BYTES) {
            words = ModelRules.WORDS_TOO_BIG;
        } else if (!ModelRules.enoughRoom(room(), Math.max(0, size))) {
            words = ModelRules.WORDS_SPACE;
        } else if (!dir.isDirectory() && !dir.mkdirs()) {
            words = ModelRules.WORDS_WRITE;
        }
        long got = -1;
        if (words == null) {
            try {
                InputStream in = cr.openInputStream(uri);
                if (in == null) {
                    throw new IOException("no stream");
                }
                got = d.copy(in, part, 0, size > 0 ? size : -1, this::room, (done, t) -> progress(id, done, t));
                if (size > 0 && got != size) {
                    words = ModelRules.WORDS_COPY_STOPPED;
                }
            } catch (ModelDownload.Stop e) {
                words = e.words;
            } catch (InterruptedIOException e) {
                words = d.isCancelled() ? null : ModelRules.WORDS_COPY_STOPPED;
            } catch (IOException | RuntimeException e) {
                Log.i(TAG, "model copy failed: " + e);
                words = e instanceof IOException && ModelDownload.noSpace((IOException) e)
                        ? ModelRules.WORDS_SPACE : ModelRules.WORDS_READ;
            }
        }
        if (d.isCancelled() || words != null) {
            ModelDownload.deleteFile(part);
            if (!d.isCancelled()) {
                fail(id, words);
            }
            return;
        }
        ModelState.Model m = new ModelState.Model(newId(), name, got, ModelState.FROM_FILE, "",
                System.currentTimeMillis());
        if (!part.renameTo(fileOf(m))) {
            ModelDownload.deleteFile(part);
            fail(id, ModelRules.WORDS_WRITE);
            return;
        }
        add(id, m);
    }

    /** Waits before a new try; false when the task was cancelled meanwhile. */
    private static boolean pause(ModelDownload d, long ms) {
        long end = SystemClock.uptimeMillis() + ms;
        while (SystemClock.uptimeMillis() < end) {
            if (d.isCancelled()) {
                return false;
            }
            SystemClock.sleep(200);
        }
        return !d.isCancelled();
    }

    private void progress(int id, long done, long total) {
        long now = SystemClock.uptimeMillis();
        synchronized (this) {
            if (id != job || task == null) {
                return;
            }
            task = task.at(done, Math.max(0, total));
            if (now - lastNews < ModelRules.PROGRESS_EVERY_MS) {
                return;
            }
            lastNews = now;
        }
        changed();
    }

    private void fail(int id, String words) {
        synchronized (this) {
            if (id != job || task == null) {
                return;
            }
            running = null;
            task = ModelState.Task.failed(task.kind, task.name, words);
        }
        changed();
    }

    private void add(int id, ModelState.Model m) {
        boolean stale;
        synchronized (this) {
            stale = id != job;
            setIndex(index.plus(m));          // finished is finished, even if the player cancelled just now
            if (!stale) {
                running = null;
                task = null;
            }
        }
        changed();
    }

    // ================================================================ helpers

    /** Called with the lock held. */
    private int startTask(ModelState.Task t, ModelDownload d) {
        job++;
        running = d;
        task = t;
        lastNews = 0;
        return job;
    }

    private void refuse(String kind, String name, String words) {
        synchronized (this) {
            if (task != null && task.isRunning()) {
                return;
            }
            task = ModelState.Task.failed(kind, name, words);
        }
        changed();
    }

    private void changed() {
        for (Runnable r : listeners) {
            try {
                r.run();
            } catch (RuntimeException e) {
                Log.w(TAG, "model store listener", e);
            }
        }
    }

    private void work(Runnable r) {
        try {
            worker.execute(r);
        } catch (RejectedExecutionException ignored) {
            // never shut down
        }
    }

    private String newId() {
        String id;
        synchronized (this) {
            do {
                id = ModelRules.newId(System.currentTimeMillis(), random);
            } while (index.find(id) != null || new File(dir, id + ".gguf").exists());
        }
        return id;
    }

    /**
     * The room a copy may use, counting what Android would clear from other apps' caches for it;
     * below 0 when Android does not say. Worker thread (Android may clear caches meanwhile).
     */
    private long room() {
        try {
            StorageManager sm = storage;
            File where = dir.isDirectory() ? dir : filesDir;
            return sm == null ? where.getUsableSpace() : sm.getAllocatableBytes(sm.getUuidForPath(where));
        } catch (IOException | RuntimeException e) {
            return -1;
        }
    }

    // ---- the kept list ----

    /**
     * The kept list as the app left it. When it is missing or damaged, the copy that was being
     * saved (index.json.tmp) is tried; what can still be read of either is kept in
     * {@link #remembered} for the names of models that {@link #tidy} finds again.
     */
    private ModelState.Index readIndex() {
        String main = readSmall(new File(dir, INDEX));
        String tmp = readSmall(new File(dir, INDEX + ".tmp"));
        remembered = ModelState.Index.remembered(main, tmp);
        ModelState.Index i = ModelState.Index.pick(main, tmp);
        if (ModelState.Index.parseOrNull(main) == null && (main != null || tmp != null)) {
            rewriteIndex = true;
            Log.w(TAG, "the model list was " + (main == null ? "missing" : "damaged")
                    + (i != null ? ": its last saved copy is used" : ": the models are found again by their files"));
        }
        return i == null ? ModelState.Index.EMPTY : i;
    }

    /** A small text file, or null when it is missing, too big or cannot be read. */
    private static String readSmall(File f) {
        if (!f.isFile() || f.length() > 4L * 1024 * 1024) {
            return null;
        }
        try {
            return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
        } catch (IOException e) {
            Log.w(TAG, "could not read " + f.getName() + ": " + e);
            return null;
        }
    }

    /** Keeps the list on the phone (written whole, then renamed, so it is never half written). Lock held. */
    private void setIndex(ModelState.Index next) {
        index = next;
        if (!dir.isDirectory() && !dir.mkdirs()) {
            Log.w(TAG, "no models folder");
            return;
        }
        File tmp = new File(dir, INDEX + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(next.toJson().getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (IOException e) {
            Log.w(TAG, "model list could not be kept: " + e);
            return;
        }
        if (!tmp.renameTo(new File(dir, INDEX))) {
            Log.w(TAG, "model list could not be kept");
        }
    }

    /**
     * After a start: models whose file is gone leave the list, sizes are corrected, model files the
     * list does not name are put back on it ({@link ModelState.Tidy}: a lost or damaged list never
     * costs the player a model), and only half-done copies and downloads nobody went on with for a
     * week are deleted. Half-done downloads stay otherwise, so the same link goes on from there.
     */
    private void tidy() {
        File[] files = dir.listFiles();
        if (files == null) {
            return;
        }
        // the first bytes of model files, read before taking the lock (the page may ask meanwhile)
        Map<String, Boolean> magic = new HashMap<>();
        for (File f : files) {
            if (ModelState.Tidy.modelId(f.getName()) != null && f.isFile()) {
                magic.put(f.getName(), startsLikeGguf(f));
            }
        }
        boolean changedList = false;
        int found = 0;
        synchronized (this) {
            List<ModelState.Model> keep = new ArrayList<>();
            for (ModelState.Model m : index.models) {
                File f = fileOf(m);
                if (!f.isFile()) {
                    changedList = true;
                } else if (f.length() != m.size) {
                    keep.add(m.withSize(f.length()));
                    changedList = true;
                } else {
                    keep.add(m);
                }
            }
            ModelState.Index next = index.replacing(keep);
            changedList |= rewriteIndex;
            rewriteIndex = false;
            long now = System.currentTimeMillis();
            boolean busy = task != null && task.isRunning();
            for (File f : files) {
                String n = f.getName();
                String id = ModelState.Tidy.modelId(n);
                boolean known = id != null && next.find(id) != null;
                switch (ModelState.Tidy.fate(n, known, magic.get(n), now - f.lastModified(), busy)) {
                    case RECOVER:
                        next = next.plus(ModelState.Tidy.recovered(id, f.length(), f.lastModified(), remembered));
                        changedList = true;
                        found++;
                        break;
                    case DELETE:
                        ModelDownload.deleteFile(f);
                        break;
                    default:
                        break;
                }
            }
            remembered = null;
            if (changedList) {
                setIndex(next);
            }
        }
        if (found > 0) {
            Log.w(TAG, found + (found == 1 ? " model was" : " models were") + " not on the list: put back on it");
        }
        if (changedList) {
            changed();
        }
    }

    /** TRUE: the file starts with "GGUF"; FALSE: it does not; null: it could not be read. */
    private static Boolean startsLikeGguf(File f) {
        byte[] head = new byte[4];
        try (InputStream in = new FileInputStream(f)) {
            int got = 0;
            while (got < head.length) {
                int r = in.read(head, got, head.length - got);
                if (r < 0) {
                    break;
                }
                got += r;
            }
            return ModelRules.ggufMagic(head, got);
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }
}
