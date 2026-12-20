package com.indicity.game;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;

import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;

/**
 * Writes a text file into the phone's Downloads folder through MediaStore. This needs no
 * permission on Android 10 and newer, and the file can only ever land in Downloads.
 */
final class Downloads {

    private Downloads() {
    }

    /**
     * Saves {@code text} as UTF-8. Not for the main thread (it writes to storage).
     *
     * @param safeName a name already cleaned by {@link FileTypes#safeName}
     * @return the name the file really got (Android adds " (1)" when the name is taken),
     *         or null when it could not be saved
     */
    static String saveText(Context context, String safeName, String mime, String text) {
        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);      // hidden from other apps until complete
        Uri uri = null;
        try {
            uri = resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values);
            if (uri == null) {
                return null;
            }
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) {
                    throw new IOException("no stream");
                }
                Writer writer = new OutputStreamWriter(out, StandardCharsets.UTF_8);
                writer.write(text);
                writer.flush();
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
            String shown = safeName;
            try (Cursor c = resolver.query(uri, new String[] {MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst() && c.getString(0) != null && !c.getString(0).isEmpty()) {
                    shown = c.getString(0);
                }
            }
            return shown;
        } catch (IOException | RuntimeException e) {
            if (uri != null) {
                try {
                    resolver.delete(uri, null, null);           // no half-written file left behind
                } catch (RuntimeException ignored) {
                    // nothing more to do
                }
            }
            return null;
        }
    }
}
