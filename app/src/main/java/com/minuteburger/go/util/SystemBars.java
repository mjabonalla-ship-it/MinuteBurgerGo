package com.minuteburger.go.util;

import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

/**
 * Edge-to-edge (Android 15 enforces it): the yellow top bar runs under the
 * status bar and bottom bars sit above the navigation bar and the keyboard.
 */
public final class SystemBars {
    private SystemBars() {}

    public static void top(View view) {
        pad(view, true, false);
    }

    public static void bottom(View view) {
        pad(view, false, true);
    }

    private static void pad(View view, boolean top, boolean bottom) {
        final int l = view.getPaddingLeft(), t = view.getPaddingTop(), r = view.getPaddingRight(), b = view.getPaddingBottom();
        ViewCompat.setOnApplyWindowInsetsListener(view, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            int bottomInset = Math.max(bars.bottom, ime.bottom);
            v.setPadding(l + bars.left, t + (top ? bars.top : 0), r + bars.right, b + (bottom ? bottomInset : 0));
            return windowInsets;
        });
        ViewCompat.requestApplyInsets(view);
    }
}
