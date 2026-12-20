package com.indicity.game;

import android.graphics.Insets;
import android.os.Build;
import android.view.DisplayCutout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

/**
 * The whole screen for the game: the system bars are hidden (a swipe from the edge shows them
 * for a moment), and the game is kept clear of the camera cutout and of the on-screen keyboard.
 */
final class Immersive {

    private Immersive() {
    }

    /**
     * Hides the status bar and the navigation bar. Android brings them back after dialogs and the
     * keyboard, so this is called again whenever the window gets the focus.
     */
    @SuppressWarnings("deprecation")    // setDecorFitsSystemWindows, only called on Android 11 to 14
    static void hideBars(Window window) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                // Android 11 to 14: draw under the bars too. From Android 15 on an app built for
                // it always does, and this call is deprecated there.
                window.setDecorFitsSystemWindows(false);
            }
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            hideBarsAndroid10(window);
        }
    }

    /** Android 10 only: the old way, which newer Androids replaced by WindowInsetsController. */
    @SuppressWarnings("deprecation")
    private static void hideBarsAndroid10(Window window) {
        // No LAYOUT_STABLE on purpose: with it Android would keep reporting the hidden bars and
        // the game would lose that space for nothing.
        window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    /**
     * Gives {@code root} padding for everything that would cover the game: the camera cutout, the
     * on-screen keyboard (so typing boxes are not hidden), and the system bars while they are
     * really showing. With the bars hidden and no keyboard the padding is only the cutout.
     */
    static void padForInsets(View root) {
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets in = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime());
                view.setPadding(in.left, in.top, in.right, in.bottom);
                return WindowInsets.CONSUMED;
            }
            return padAndroid10(view, insets);
        });
        root.requestApplyInsets();
    }

    @SuppressWarnings("deprecation")
    private static WindowInsets padAndroid10(View view, WindowInsets insets) {
        Insets bars = insets.getSystemWindowInsets();       // visible bars and the keyboard
        DisplayCutout cutout = insets.getDisplayCutout();
        int left = bars.left;
        int top = bars.top;
        int right = bars.right;
        int bottom = bars.bottom;
        if (cutout != null) {
            left = Math.max(left, cutout.getSafeInsetLeft());
            top = Math.max(top, cutout.getSafeInsetTop());
            right = Math.max(right, cutout.getSafeInsetRight());
            bottom = Math.max(bottom, cutout.getSafeInsetBottom());
        }
        view.setPadding(left, top, right, bottom);
        return insets.consumeSystemWindowInsets();
    }
}
