package com.indicity.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import java.text.DateFormat;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The app's own file picker: a panel INSIDE the game's screen, so it keeps the way the game is
 * held (Android's own picker is another app and turns the phone as it likes). It lists the files
 * of folders the player let the app see once (Android's "choose a folder", kept with a lasting
 * read permission: no storage permission is needed), newest first, and the files picked before
 * with the phone's picker. "📂 Phone's picker" opens Android's own one as before.
 *
 * Only the kinds the page asked for are shown ({@link FileTypes#accepts}). Picked files go back
 * as content:// addresses, exactly like Android's picker gives them. Main thread only; the
 * folders are read on a background thread.
 */
final class FilePicker {

    private static final String TAG = MainActivity.TAG;
    /** startActivityForResult: Android's "choose a folder". */
    static final int REQUEST_TREE = 2;

    /** The answer: the files, or null when nothing was picked (always called exactly once). */
    interface Done {
        void picked(Uri[] files);
    }

    /** One line of the list. */
    private static final class Entry {
        static final int FOLDER = 0;
        static final int FILE = 1;
        static final int HEADER = 2;
        static final int ROOT = 3;      // a folder the player let the app see

        final int kind;
        final String name;
        final String mime;
        final long size;
        final long modified;
        final Uri tree;                 // FOLDER, ROOT: the folder's tree
        final String docId;             // FOLDER, ROOT
        final Uri uri;                  // FILE: what goes back to the page

        Entry(int kind, String name, String mime, long size, long modified, Uri tree, String docId, Uri uri) {
            this.kind = kind;
            this.name = name == null ? "" : name;
            this.mime = mime == null ? "" : mime;
            this.size = size;
            this.modified = modified;
            this.tree = tree;
            this.docId = docId;
            this.uri = uri;
        }
    }

    /** A folder on the way down. */
    private static final class Place {
        final Uri tree;
        final String docId;
        final String name;

        Place(Uri tree, String docId, String name) {
            this.tree = tree;
            this.docId = docId;
            this.name = name;
        }
    }

    private final Activity activity;
    private final FrameLayout root;
    private final PickerStore store;
    private final ContentResolver resolver;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService reader = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "file-picker");
        t.setDaemon(true);
        return t;
    });

    // the open request (null fields when closed)
    private Trail trail;                     // the app's trail: the kind and size of each file picked
    private Object owner;
    private Done done;
    private Runnable phonePicker;
    private List<String> accept = new ArrayList<>();
    private boolean many;
    private String title = "";
    private final Deque<Place> path = new ArrayDeque<>();
    private final Map<String, Uri> chosen = new LinkedHashMap<>();
    private final List<Entry> entries = new ArrayList<>();
    private int generation;

    // the views
    private FrameLayout overlay;
    private TextView titleView;
    private TextView placeView;
    private TextView infoView;
    private Button upButton;
    private Button useButton;
    private Adapter adapter;

    FilePicker(Activity activity, FrameLayout root) {
        this.activity = activity;
        this.root = root;
        this.store = new PickerStore(activity);
        this.resolver = activity.getContentResolver();
    }

    boolean isOpen() {
        return overlay != null;
    }

    /**
     * Shows the picker. A picker already open answers "nothing" first.
     *
     * @param owner       who asks (to close it with {@link #closeFor})
     * @param acceptTypes the page's "accept" list (null: any file)
     * @param phone       "📂 Phone's picker": opens Android's own picker. This one is then closed
     *                    WITHOUT answering: the phone's picker answers the request.
     */
    void show(Object owner, String heading, String[] acceptTypes, boolean allowMany, Done answer, Runnable phone) {
        if (isOpen()) {
            finish(null);
        }
        this.owner = owner;
        this.done = answer;
        this.phonePicker = phone;
        this.accept = FileTypes.acceptList(acceptTypes);
        this.many = allowMany;
        this.title = heading;
        path.clear();
        chosen.clear();
        build();
        refresh();
    }

    /** Back button: up one folder, or closed with nothing picked. */
    void back() {
        if (!isOpen()) {
            return;
        }
        if (!path.isEmpty()) {
            path.pop();
            refresh();
        } else {
            finish(null);
        }
    }

    /** Closes it (answering nothing) when it was opened by {@code who}. */
    void closeFor(Object who) {
        if (isOpen() && owner == who) {
            finish(null);
        }
    }

    // ---------------------------------------------------------------- remembering the phone picker's files

    /**
     * Files picked with the phone's own picker: kept (with a lasting read permission when Android
     * gave one) so they show under "Picked before" next time.
     */
    /** The trail the kind and size of each picked file go to (never its name). */
    void useTrail(Trail t) {
        trail = t;
    }

    void remember(Uri[] files) {
        if (files == null) {
            return;
        }
        for (Uri u : files) {
            if (u == null) {
                continue;
            }
            try {
                resolver.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (SecurityException e) {
                if (trail != null) {
                    trail.add("file picked (from a picker without lasting permission)");
                }
                continue;               // a picker that gave no lasting permission: it would not open later
            }
            String name = "";
            long size = -1;
            try (Cursor c = resolver.query(u, new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    name = c.isNull(0) ? "" : c.getString(0);
                    size = c.isNull(1) ? -1 : c.getLong(1);
                }
            } catch (RuntimeException e) {
                // the name stays unknown
            }
            if (trail != null) {
                trail.add(FileTypes.pickedNote(name, size));
            }
            String mime = null;
            try {
                mime = resolver.getType(u);
            } catch (RuntimeException e) {
                mime = null;
            }
            for (String gone : store.addRecent(new PickerStore.Recent(u.toString(), name, mime, size, System.currentTimeMillis()))) {
                release(gone);
            }
        }
    }

    // ---------------------------------------------------------------- Android's "choose a folder"

    private void addFolder() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        // start in Download, where most files arrive
        i.putExtra(DocumentsContract.EXTRA_INITIAL_URI,
                DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Download"));
        try {
            activity.startActivityForResult(i, REQUEST_TREE);
        } catch (ActivityNotFoundException | SecurityException e) {
            info(activity.getString(R.string.picker_no_folders_app));
        }
    }

    /** Android's "choose a folder" closed. Called by MainActivity.onActivityResult. */
    void onTreePicked(int resultCode, Intent data) {
        Uri tree = resultCode == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (tree == null) {
            return;
        }
        try {
            resolver.takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (SecurityException e) {
            Log.w(TAG, "no lasting permission for the folder", e);
        }
        for (String gone : store.addFolder(tree.toString())) {
            release(gone);
        }
        if (isOpen()) {
            path.clear();
            String id;
            try {
                id = DocumentsContract.getTreeDocumentId(tree);
            } catch (IllegalArgumentException e) {
                refresh();
                return;
            }
            path.push(new Place(tree, id, ""));
            refresh();
        }
    }

    private void release(String uri) {
        try {
            resolver.releasePersistableUriPermission(Uri.parse(uri), Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (RuntimeException e) {
            // it was not held
        }
    }

    // ---------------------------------------------------------------- reading the folders (background)

    private void refresh() {
        final int gen = ++generation;
        final Place at = path.peek();
        final List<String> acc = new ArrayList<>(accept);
        entries.clear();
        if (adapter != null) {
            adapter.notifyDataSetChanged();
        }
        updateBars(null);
        info(activity.getString(R.string.picker_reading));
        reader.execute(() -> {
            List<Entry> list = new ArrayList<>();
            String note;
            String placeName = null;
            if (at == null) {
                note = readHome(list, acc);
            } else {
                placeName = at.name.isEmpty() ? nameOf(at.tree, at.docId) : at.name;
                note = readFolder(at, list, acc);
            }
            final String n = note;
            final String pn = placeName;
            main.post(() -> {
                if (gen != generation || !isOpen()) {
                    return;
                }
                entries.clear();
                entries.addAll(list);
                adapter.notifyDataSetChanged();
                updateBars(pn);
                info(n);
            });
        });
    }

    /** The start: the folders the player chose, then files picked before. @return a note or null */
    private String readHome(List<Entry> list, List<String> acc) {
        List<String> folders = store.folders();
        for (String f : folders) {
            Uri tree = Uri.parse(f);
            String id;
            try {
                id = DocumentsContract.getTreeDocumentId(tree);
            } catch (IllegalArgumentException e) {
                continue;
            }
            String name = nameOf(tree, id);
            if (name == null) {
                continue;               // the permission is gone (or the folder): not shown
            }
            list.add(new Entry(Entry.ROOT, name, DocumentsContract.Document.MIME_TYPE_DIR, -1, 0, tree, id, null));
        }
        List<Entry> recent = new ArrayList<>();
        for (PickerStore.Recent r : store.recent()) {
            if (FileTypes.accepts(acc, r.name, r.mime) && readable(Uri.parse(r.uri))) {
                recent.add(new Entry(Entry.FILE, r.name, r.mime, r.size, r.at, null, null, Uri.parse(r.uri)));
            }
        }
        if (!recent.isEmpty()) {
            list.add(new Entry(Entry.HEADER, activity.getString(R.string.picker_recent), "", -1, 0, null, null, null));
            list.addAll(recent);
        }
        if (folders.isEmpty()) {
            return activity.getString(R.string.picker_first_time);
        }
        return list.isEmpty() ? activity.getString(R.string.picker_nothing) : null;
    }

    /** One folder: its folders (by name), then its files that fit (newest first). @return a note or null */
    private String readFolder(Place at, List<Entry> list, List<String> acc) {
        Uri children;
        try {
            children = DocumentsContract.buildChildDocumentsUriUsingTree(at.tree, at.docId);
        } catch (IllegalArgumentException e) {
            return activity.getString(R.string.picker_cannot_read);
        }
        List<Entry> folders = new ArrayList<>();
        List<Entry> files = new ArrayList<>();
        int hidden = 0;
        String[] cols = {
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE,
            DocumentsContract.Document.COLUMN_LAST_MODIFIED,
        };
        try (Cursor c = resolver.query(children, cols, null, null, null)) {
            if (c == null) {
                return activity.getString(R.string.picker_cannot_read);
            }
            while (c.moveToNext()) {
                String id = c.getString(0);
                String name = c.isNull(1) ? "" : c.getString(1);
                String mime = c.isNull(2) ? "" : c.getString(2);
                long size = c.isNull(3) ? -1 : c.getLong(3);
                long mod = c.isNull(4) ? 0 : c.getLong(4);
                if (id == null || name.startsWith(".")) {
                    continue;
                }
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    folders.add(new Entry(Entry.FOLDER, name, mime, -1, mod, at.tree, id, null));
                } else if (FileTypes.accepts(acc, name, mime)) {
                    files.add(new Entry(Entry.FILE, name, mime, size, mod, null, null,
                            DocumentsContract.buildDocumentUriUsingTree(at.tree, id)));
                } else {
                    hidden++;
                }
            }
        } catch (RuntimeException e) {
            Log.w(TAG, "the folder could not be read", e);
            return activity.getString(R.string.picker_cannot_read);
        }
        Collections.sort(folders, (a, b) -> a.name.compareToIgnoreCase(b.name));
        Collections.sort(files, (a, b) -> Long.compare(b.modified, a.modified));
        list.addAll(folders);
        list.addAll(files);
        if (list.isEmpty()) {
            return hidden > 0 ? activity.getString(R.string.picker_none_fit, hidden) : activity.getString(R.string.picker_empty);
        }
        return null;
    }

    /** The name of a folder (null when it cannot be read any more). */
    private String nameOf(Uri tree, String docId) {
        try (Cursor c = resolver.query(DocumentsContract.buildDocumentUriUsingTree(tree, docId),
                new String[] {DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String n = c.isNull(0) ? "" : c.getString(0);
                return n.isEmpty() ? "?" : n;
            }
        } catch (RuntimeException e) {
            return null;
        }
        return null;
    }

    private boolean readable(Uri u) {
        try (Cursor c = resolver.query(u, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            return c != null && c.moveToFirst();
        } catch (RuntimeException e) {
            return false;
        }
    }

    // ---------------------------------------------------------------- choosing

    private void tapped(Entry e) {
        if (e.kind == Entry.HEADER) {
            return;
        }
        if (e.kind == Entry.FOLDER || e.kind == Entry.ROOT) {
            path.push(new Place(e.tree, e.docId, e.name));
            refresh();
            return;
        }
        if (!many) {
            finish(new Uri[] {e.uri});
            return;
        }
        String key = e.uri.toString();
        if (chosen.containsKey(key)) {
            chosen.remove(key);
        } else {
            chosen.put(key, e.uri);
        }
        adapter.notifyDataSetChanged();
        updateBars(null);
    }

    private boolean longTapped(Entry e) {
        if (e.kind != Entry.ROOT && !(e.kind == Entry.FILE && path.isEmpty())) {
            return false;
        }
        final boolean folder = e.kind == Entry.ROOT;
        new AlertDialog.Builder(activity)
                .setMessage(activity.getString(folder ? R.string.picker_forget_folder : R.string.picker_forget_file, e.name))
                .setPositiveButton(R.string.picker_forget, (d, w) -> {
                    if (folder) {
                        store.removeFolder(e.tree.toString());
                        release(e.tree.toString());
                    } else {
                        store.removeRecent(e.uri.toString());
                        release(e.uri.toString());
                    }
                    refresh();
                })
                .setNegativeButton(android.R.string.cancel, null)
                .show();
        return true;
    }

    /** Ends the request: closes the panel, then answers. */
    private void finish(Uri[] files) {
        Done d = done;
        done = null;
        owner = null;
        phonePicker = null;
        generation++;
        if (overlay != null) {
            root.removeView(overlay);
            overlay = null;
        }
        adapter = null;
        if (activity instanceof MainActivity) {
            ((MainActivity) activity).focusGame();
        }
        if (d != null) {
            d.picked(files == null || files.length == 0 ? null : files);
        }
    }

    private void usePhonePicker() {
        Runnable r = phonePicker;
        Done d = done;
        // closed without an answer: the phone's picker answers instead
        done = null;
        finish(null);
        if (r != null) {
            r.run();
        } else if (d != null) {
            d.picked(null);
        }
    }

    // ---------------------------------------------------------------- the views

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, activity.getResources().getDisplayMetrics()));
    }

    private static GradientDrawable round(int color, float radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(radius);
        return g;
    }

    private Button button(String text, View.OnClickListener click) {
        Button b = new Button(activity);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setBackground(round(0x33FFFFFF, dp(10)));
        b.setMinHeight(dp(48));
        b.setMinimumHeight(dp(48));
        b.setPadding(dp(14), dp(6), dp(14), dp(6));
        b.setOnClickListener(click);
        return b;
    }

    private void build() {
        overlay = new FrameLayout(activity);
        overlay.setBackgroundColor(0xCC000000);
        overlay.setClickable(true);                     // the game under it gets no taps
        overlay.setFocusable(true);

        LinearLayout panel = new LinearLayout(activity);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackground(round(0xF21B1430, dp(16)));
        panel.setPadding(dp(12), dp(10), dp(12), dp(10));
        FrameLayout.LayoutParams plp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        plp.setMargins(dp(12), dp(10), dp(12), dp(10));
        overlay.addView(panel, plp);

        LinearLayout top = new LinearLayout(activity);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        upButton = button(activity.getString(R.string.picker_up), v -> back());
        top.addView(upButton, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout heads = new LinearLayout(activity);
        heads.setOrientation(LinearLayout.VERTICAL);
        heads.setPadding(dp(10), 0, dp(10), 0);
        titleView = new TextView(activity);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setSingleLine(true);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        placeView = new TextView(activity);
        placeView.setTextColor(0xB3FFFFFF);
        placeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        placeView.setSingleLine(true);
        placeView.setEllipsize(TextUtils.TruncateAt.START);
        heads.addView(titleView);
        heads.addView(placeView);
        top.addView(heads, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        top.addView(button(activity.getString(R.string.picker_cancel), v -> finish(null)));
        panel.addView(top);

        infoView = new TextView(activity);
        infoView.setTextColor(0xE6FFFFFF);
        infoView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        infoView.setPadding(dp(4), dp(8), dp(4), dp(4));
        panel.addView(infoView);

        ListView list = new ListView(activity);
        list.setDivider(null);
        list.setCacheColorHint(Color.TRANSPARENT);
        list.setSelector(round(0x22FFFFFF, dp(10)));
        adapter = new Adapter();
        list.setAdapter(adapter);
        list.setOnItemClickListener((p, v, pos, id) -> {
            if (pos >= 0 && pos < entries.size()) {
                tapped(entries.get(pos));
            }
        });
        list.setOnItemLongClickListener((p, v, pos, id) -> pos >= 0 && pos < entries.size() && longTapped(entries.get(pos)));
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1);
        llp.setMargins(0, dp(4), 0, dp(6));
        panel.addView(list, llp);

        LinearLayout bottom = new LinearLayout(activity);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        blp.setMargins(0, 0, dp(8), 0);
        bottom.addView(button(activity.getString(R.string.picker_add_folder), v -> addFolder()), blp);
        bottom.addView(button(activity.getString(R.string.picker_phone), v -> usePhonePicker()), blp);
        View gap = new View(activity);
        bottom.addView(gap, new LinearLayout.LayoutParams(0, 1, 1));
        useButton = button("", v -> finish(chosen.values().toArray(new Uri[0])));
        useButton.setBackground(round(0xFF2E9E5B, dp(10)));
        bottom.addView(useButton);
        panel.addView(bottom);

        root.addView(overlay, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        overlay.bringToFront();
        overlay.requestFocus();
    }

    private void updateBars(String placeName) {
        if (!isOpen()) {
            return;
        }
        titleView.setText(title);
        upButton.setVisibility(path.isEmpty() ? View.GONE : View.VISIBLE);
        if (path.isEmpty()) {
            placeView.setText(activity.getString(accept.isEmpty() ? R.string.picker_any : R.string.picker_kinds, kinds()));
        } else if (placeName != null) {
            StringBuilder b = new StringBuilder("📁 ");
            List<Place> down = new ArrayList<>(path);
            Collections.reverse(down);
            for (int i = 0; i < down.size(); i++) {
                String n = i == down.size() - 1 ? placeName : down.get(i).name;
                b.append(i == 0 ? "" : " › ").append(n);
            }
            placeView.setText(b.toString());
        }
        useButton.setVisibility(many ? View.VISIBLE : View.GONE);
        useButton.setEnabled(!chosen.isEmpty());
        useButton.setAlpha(chosen.isEmpty() ? 0.5f : 1f);
        useButton.setText(activity.getString(R.string.picker_use, chosen.size()));
    }

    private String kinds() {
        return TextUtils.join(" ", accept);
    }

    private void info(String text) {
        if (infoView == null) {
            return;
        }
        infoView.setText(text == null ? "" : text);
        infoView.setVisibility(text == null || text.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private static String icon(Entry e) {
        if (e.kind == Entry.FOLDER || e.kind == Entry.ROOT) {
            return "📁";
        }
        String n = e.name.toLowerCase(Locale.ROOT);
        String m = e.mime.toLowerCase(Locale.ROOT);
        if (n.endsWith(".glb") || n.endsWith(".gltf") || n.endsWith(".fbx") || n.endsWith(".obj") || n.endsWith(".vrm")) {
            return "🧍";
        }
        if (n.endsWith(".gguf")) {
            return "🧩";
        }
        if (n.endsWith(".bvh")) {
            return "🎞";
        }
        if (n.endsWith(".zip")) {
            return "🗜";
        }
        if (m.startsWith("image/")) {
            return "🖼";
        }
        if (m.startsWith("video/")) {
            return "🎬";
        }
        if (m.startsWith("audio/")) {
            return "🎵";
        }
        return "📄";
    }

    private final class Adapter extends BaseAdapter {
        private final DateFormat when = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT);

        @Override
        public int getCount() {
            return entries.size();
        }

        @Override
        public Object getItem(int position) {
            return entries.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public int getViewTypeCount() {
            return 2;
        }

        @Override
        public int getItemViewType(int position) {
            return entries.get(position).kind == Entry.HEADER ? 1 : 0;
        }

        @Override
        public boolean isEnabled(int position) {
            return entries.get(position).kind != Entry.HEADER;
        }

        @Override
        public View getView(int position, View convert, ViewGroup parent) {
            Entry e = entries.get(position);
            if (e.kind == Entry.HEADER) {
                TextView h = convert instanceof TextView ? (TextView) convert : new TextView(activity);
                h.setTextColor(0x99FFFFFF);
                h.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
                h.setTypeface(Typeface.DEFAULT_BOLD);
                h.setPadding(dp(8), dp(14), dp(8), dp(4));
                h.setText(e.name);
                return h;
            }
            Row row = convert instanceof LinearLayout && convert.getTag() instanceof Row ? (Row) convert.getTag() : new Row();
            boolean on = e.uri != null && chosen.containsKey(e.uri.toString());
            row.icon.setText(on ? "✅" : icon(e));
            row.name.setText(e.name);
            String detail;
            if (e.kind == Entry.ROOT) {
                detail = activity.getString(R.string.picker_folder_hint);
            } else if (e.kind == Entry.FOLDER) {
                detail = activity.getString(R.string.picker_folder);
            } else {
                String s = FileTypes.sizeText(e.size);
                String d = e.modified > 0 ? when.format(new Date(e.modified)) : "";
                detail = s.isEmpty() ? d : d.isEmpty() ? s : s + " · " + d;
            }
            row.detail.setText(detail);
            row.detail.setVisibility(detail.isEmpty() ? View.GONE : View.VISIBLE);
            row.view.setBackground(on ? round(0x445CE1FF, dp(10)) : null);
            return row.view;
        }
    }

    /** One file or folder line: big enough for a thumb. */
    private final class Row {
        final LinearLayout view = new LinearLayout(activity);
        final TextView icon = new TextView(activity);
        final TextView name = new TextView(activity);
        final TextView detail = new TextView(activity);

        Row() {
            view.setOrientation(LinearLayout.HORIZONTAL);
            view.setGravity(Gravity.CENTER_VERTICAL);
            view.setMinimumHeight(dp(60));
            view.setPadding(dp(10), dp(6), dp(10), dp(6));
            icon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
            icon.setGravity(Gravity.CENTER);
            view.addView(icon, new LinearLayout.LayoutParams(dp(44), ViewGroup.LayoutParams.WRAP_CONTENT));
            LinearLayout texts = new LinearLayout(activity);
            texts.setOrientation(LinearLayout.VERTICAL);
            texts.setPadding(dp(10), 0, 0, 0);
            name.setTextColor(Color.WHITE);
            name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            name.setSingleLine(true);
            name.setEllipsize(TextUtils.TruncateAt.MIDDLE);
            detail.setTextColor(0x99FFFFFF);
            detail.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            detail.setSingleLine(true);
            texts.addView(name);
            texts.addView(detail);
            view.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            view.setTag(this);
        }
    }
}
