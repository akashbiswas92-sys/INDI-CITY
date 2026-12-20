package com.indicity.game;

import android.graphics.Bitmap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Watches where the view goes: only the game stays inside, other links open outside, the rest is
 * refused. Also reports to {@link MainActivity} when a page starts, is ready, fails, or when
 * Android closes the process that draws the page.
 */
final class GameWebClient extends WebViewClient {

    private final MainActivity activity;

    GameWebClient(MainActivity activity) {
        this.activity = activity;
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        String url = request.getUrl() == null ? null : request.getUrl().toString();
        GameUrls.Where where = GameUrls.where(url);
        if (!request.isForMainFrame()) {
            // A frame inside the page: web addresses stay in that frame, everything else is refused.
            return where == GameUrls.Where.REFUSED;
        }
        if (where == GameUrls.Where.GAME) {
            return false;
        }
        if (where == GameUrls.Where.OUTSIDE) {
            activity.openOutside(url);
        }
        return true;
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap favicon) {
        activity.onPageStarted(view, url);
    }

    @Override
    public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
        activity.onPageAddress(view, url);
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        activity.onPageFinished(view, url);
    }

    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        if (request.isForMainFrame()) {
            // the code and Android's words only: never the address (it can hold a sign-in link)
            android.util.Log.w(MainActivity.TAG, "page failed: error " + error.getErrorCode() + " " + error.getDescription());
            activity.onPageFailed(view);
        }
    }

    @Override
    public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
        if (request.isForMainFrame()) {
            android.util.Log.w(MainActivity.TAG, "page failed: the website answered " + errorResponse.getStatusCode());
            activity.onPageFailed(view);
        }
    }

    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        // Always true: "we handled it". With false Android would close the whole app.
        // didCrash false: Android closed it (to free memory); the priority it had then says how
        // much Android wanted to keep it (2 = important: it was on screen, 0 = waived).
        activity.onRendererGone(view, detail != null && detail.didCrash(),
                detail == null ? -1 : detail.rendererPriorityAtExit());
        return true;
    }
}
