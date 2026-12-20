package com.indicity.game;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

/**
 * Keeps the app alive while a model is downloaded or copied (a foreground service of the kind
 * "dataSync"), with an ongoing notification "Downloading &lt;name&gt; 42%" and a Cancel button.
 *
 * It does no work itself: the work belongs to {@link ModelStore}; {@link Llm} starts this service
 * when a task begins. The service follows the store and stops as soon as no task runs.
 *
 * If the player did not allow notifications, Android hides the notification; the service and the
 * download still run.
 */
public final class ModelService extends Service {

    private static final String TAG = MainActivity.TAG;
    static final String ACTION_CANCEL = "com.indicity.game.MODEL_CANCEL";
    private static final String CHANNEL = "models";
    private static final int NOTE_ID = 3;
    /** The notification is redrawn at most this often (Android drops faster updates anyway). */
    private static final long NOTE_EVERY_MS = 1000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable refresh = this::refresh;
    private final Runnable onChange = () -> {
        main.removeCallbacks(refresh);
        main.post(refresh);
    };

    private ModelStore store;
    private boolean foreground;
    private int lastStartId;
    private long lastNote;
    private String lastText = "";

    /** Called when a task begins. Never throws. */
    static void start(Context context) {
        try {
            context.startForegroundService(new Intent(context, ModelService.class));
        } catch (IllegalStateException | SecurityException e) {
            // Android may refuse while the app is in the background: the work still runs, unguarded.
            Log.i(TAG, "model service not started: " + e);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        store = ModelStore.get(this);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, getString(R.string.note_channel),
                    NotificationManager.IMPORTANCE_LOW);
            ch.setDescription(getString(R.string.note_channel_text));
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        store.addListener(onChange);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_CANCEL.equals(intent.getAction())) {
            store.cancelTask();
        }
        lastStartId = startId;
        // Android wants startForeground soon after every startForegroundService, even when the
        // task has ended meanwhile (the service then stops at once).
        try {
            startForeground(NOTE_ID, note(store.task()), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            foreground = true;
            lastNote = SystemClock.uptimeMillis();
        } catch (RuntimeException e) {
            Log.i(TAG, "model service could not show its notification: " + e);
            foreground = false;
            stopSelf();
            return START_NOT_STICKY;
        }
        refresh();
        return START_NOT_STICKY;
    }

    /**
     * Android 15 and newer: a dataSync service may run 6 hours a day. When the time is up, the
     * download stops; its half-done file stays, so tapping Download again goes on from there.
     */
    @Override
    public void onTimeout(int startId, int fgsType) {
        store.interruptTask(ModelRules.WORDS_TIMEOUT);
        main.removeCallbacks(refresh);
        stopForeground(STOP_FOREGROUND_REMOVE);
        foreground = false;
        stopSelf();                         // at once, whatever else was asked: Android's rule
    }

    @Override
    public void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (store != null) {
            store.removeListener(onChange);
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** Follows the store: a new notification text, or the end of the service. Main thread. */
    private void refresh() {
        ModelState.Task t = store.task();
        if (t == null || !t.isRunning()) {
            stopNow();
            return;
        }
        if (!foreground) {
            return;                         // onStartCommand comes next
        }
        long now = SystemClock.uptimeMillis();
        String text = title(t);
        if (text.equals(lastText)) {
            return;
        }
        if (now - lastNote < NOTE_EVERY_MS) {
            main.removeCallbacks(refresh);
            main.postDelayed(refresh, NOTE_EVERY_MS - (now - lastNote));
            return;
        }
        lastNote = now;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) {
            try {
                nm.notify(NOTE_ID, note(t));
            } catch (RuntimeException e) {
                Log.i(TAG, "model notification: " + e);
            }
        }
    }

    private void stopNow() {
        main.removeCallbacks(refresh);
        if (foreground) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            foreground = false;
        }
        // Not when a newer start is on its way: that one shows the notification again.
        stopSelf(lastStartId);
    }

    private String title(ModelState.Task t) {
        if (t == null) {
            return getString(R.string.note_preparing);
        }
        boolean copy = ModelState.KIND_IMPORT.equals(t.kind);
        int p = t.percent();
        if (p < 0) {
            return getString(copy ? R.string.note_copying_plain : R.string.note_downloading_plain, t.name);
        }
        return getString(copy ? R.string.note_copying : R.string.note_downloading, t.name, p);
    }

    private Notification note(ModelState.Task t) {
        String text = title(t);
        lastText = text;
        Intent open = new Intent(this, MainActivity.class)
                .setAction(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent openIt = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Intent cancel = new Intent(this, ModelService.class).setAction(ACTION_CANCEL);
        PendingIntent cancelIt = PendingIntent.getService(this, 1, cancel,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Action stop = new Notification.Action.Builder(
                Icon.createWithResource(this, android.R.drawable.ic_menu_close_clear_cancel),
                getString(R.string.note_cancel), cancelIt).build();
        int p = t == null ? -1 : t.percent();
        Notification.Builder b = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(text)
                .setContentIntent(openIt)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setProgress(100, Math.max(0, p), p < 0)
                .addAction(stop);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return b.build();
    }
}
