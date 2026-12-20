package com.indicity.game;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;

/**
 * What a browser does around a page and a bare WebView does not: the file picker and the page's
 * "full screen". The page's own message boxes (alert, confirm, prompt) come from the base class:
 * the game uses them a lot, so none of the onJs… methods is overridden.
 */
final class GameChromeClient extends WebChromeClient {

    private final MainActivity activity;
    private final FrameLayout root;
    private final int fileRequestCode;

    private ValueCallback<Uri[]> filePick;          // the page waits for this answer
    private View fullView;                          // the page's full screen view, while shown
    private CustomViewCallback fullCallback;

    GameChromeClient(MainActivity activity, FrameLayout root, int fileRequestCode) {
        this.activity = activity;
        this.root = root;
        this.fileRequestCode = fileRequestCode;
    }

    // ---------------------------------------------------------------- file picker

    /**
     * The page asks for a file. The callback is ALWAYS answered (with null when nothing was
     * picked): a callback left open would make every later picker of the page dead.
     */
    @Override
    public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams params) {
        if (filePick != null) {
            // A second picker is asked for while one is open: the first request gets "nothing",
            // and the picker that is already on the screen now answers the new request.
            ValueCallback<Uri[]> earlier = filePick;
            filePick = callback;
            earlier.onReceiveValue(null);
            return true;
        }
        filePick = callback;
        String[] types = FileTypes.pickerTypes(params == null ? null : params.getAcceptTypes());
        boolean many = params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
        if (start(pickIntent(Intent.ACTION_OPEN_DOCUMENT, types, many))
                || start(pickIntent(Intent.ACTION_GET_CONTENT, types, many))) {
            return true;
        }
        answerFilePick(null);
        Toast.makeText(activity, R.string.no_file_app, Toast.LENGTH_LONG).show();
        return true;
    }

    private static Intent pickIntent(String action, String[] types, boolean many) {
        Intent intent = new Intent(action);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(types.length == 1 ? types[0] : "*/*");
        if (types.length > 1) {
            intent.putExtra(Intent.EXTRA_MIME_TYPES, types);
        }
        if (many) {
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        }
        return intent;
    }

    private boolean start(Intent intent) {
        try {
            activity.startActivityForResult(intent, fileRequestCode);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    /** The picker closed. Called by MainActivity.onActivityResult. */
    void onFilePicked(int resultCode, Intent data) {
        Uri[] picked = null;
        if (resultCode == Activity.RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                picked = new Uri[clip.getItemCount()];
                for (int i = 0; i < picked.length; i++) {
                    picked[i] = clip.getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                picked = new Uri[] {data.getData()};
            }
        }
        answerFilePick(picked);
    }

    private void answerFilePick(Uri[] picked) {
        ValueCallback<Uri[]> callback = filePick;
        filePick = null;
        if (callback != null) {
            callback.onReceiveValue(picked);
        }
    }

    // ---------------------------------------------------------------- full screen

    /**
     * The game's "Full screen" button. The view is shown over everything and the screen is held in
     * landscape while it shows, as the website does.
     */
    @Override
    public void onShowCustomView(View view, CustomViewCallback callback) {
        if (fullView != null) {
            callback.onCustomViewHidden();
            return;
        }
        fullView = view;
        fullCallback = callback;
        view.setBackgroundColor(Color.BLACK);
        root.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        activity.keepMessageOnTop();
        activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        view.requestFocus();
    }

    @Override
    public void onHideCustomView() {
        if (fullView == null) {
            return;
        }
        View view = fullView;
        CustomViewCallback callback = fullCallback;
        fullView = null;
        fullCallback = null;
        root.removeView(view);
        activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (callback != null) {
            callback.onCustomViewHidden();          // tells the page it is no longer full screen
        }
        activity.focusGame();
    }

    /** Back button: leaves full screen. @return true when it was showing */
    boolean leaveFullScreen() {
        if (fullView == null) {
            return false;
        }
        onHideCustomView();
        return true;
    }

    // ---------------------------------------------------------------- permissions asked by the page

    /** The game uses no camera or microphone through the web: voice input goes through the bridge. */
    @Override
    public void onPermissionRequest(PermissionRequest request) {
        request.deny();
    }

    @Override
    public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
        callback.invoke(origin, false, false);
    }

    // ---------------------------------------------------------------- the view is going away

    /**
     * The page is gone (Android closed it, or the Activity ends): answer what is still open and
     * take the full screen view away. The dead page is not told anything.
     */
    void reset() {
        answerFilePick(null);
        if (fullView != null) {
            root.removeView(fullView);
            fullView = null;
            fullCallback = null;
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
    }
}
