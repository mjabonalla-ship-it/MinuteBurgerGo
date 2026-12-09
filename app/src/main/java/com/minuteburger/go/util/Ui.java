package com.minuteburger.go.util;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.drawable.Drawable;
import android.view.View;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.ColorRes;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.core.view.ViewCompat;

import com.bumptech.glide.Glide;
import com.minuteburger.go.R;
import com.minuteburger.go.api.model.User;

/** Small view helpers shared by every screen. */
public final class Ui {
    private Ui() {}

    public static int dp(Context c, float dp) {
        return Math.round(dp * c.getResources().getDisplayMetrics().density);
    }

    public static int color(Context c, @ColorRes int res) {
        return ContextCompat.getColor(c, res);
    }

    public static void toast(Context c, CharSequence text) {
        Toast.makeText(c, text, Toast.LENGTH_SHORT).show();
    }

    /**
     * Status pill colors from the Mark's Eatery design: soft tints with dark text,
     * Ready gets a check.
     */
    public static void statusPill(TextView pill, String status) {
        Context c = pill.getContext();
        int bg, fg;
        Drawable check = null;
        switch (status == null ? "" : status) {
            case "pending": bg = R.color.tint_muted; fg = R.color.text; break;
            case "confirmed": bg = R.color.secondary; fg = R.color.deep; break;
            case "preparing": bg = R.color.tint_accent; fg = R.color.text; break;
            case "ready_for_pickup":
                bg = R.color.primary; fg = R.color.on_primary;
                check = ContextCompat.getDrawable(c, R.drawable.ic_check);
                break;
            default: bg = R.color.border; fg = R.color.text;
        }
        pill(pill, Format.statusLabel(status), bg, fg);
        if (check != null) {
            check = check.mutate();
            int size = dp(c, 12);
            check.setBounds(0, 0, size, size);
            check.setTint(color(c, fg));
        }
        pill.setCompoundDrawablesRelative(check, null, null, null);
        pill.setCompoundDrawablePadding(dp(c, 4));
    }

    public static void pill(TextView pill, CharSequence text, @ColorRes int bg, @ColorRes int fg) {
        Context c = pill.getContext();
        pill.setText(text);
        pill.setBackgroundResource(R.drawable.bg_pill);
        ViewCompat.setBackgroundTintList(pill, ColorStateList.valueOf(color(c, bg)));
        pill.setTextColor(color(c, fg));
    }

    /** The large avatar on Profile and Edit Profile: primary ring, bigger initials. */
    public static void bigAvatar(View root, @Nullable User user) {
        root.setBackgroundResource(R.drawable.bg_avatar);
        ((TextView) root.findViewById(R.id.avatar_initials)).setTextSize(26);
        avatar(root, user);
    }

    /** Photo when the user has one, initials otherwise. `root` is a view_avatar include. */
    public static void avatar(View root, @Nullable User user) {
        ImageView photo = root.findViewById(R.id.avatar_photo);
        TextView initials = root.findViewById(R.id.avatar_initials);
        String url = user == null ? null : user.avatarUrl;
        initials.setText(Format.initials(user == null ? null : user.fullName));
        if (url != null && !url.isEmpty()) {
            photo.setVisibility(View.VISIBLE);
            Glide.with(photo).load(imageAddress(url)).circleCrop().into(photo);
        } else {
            Glide.with(photo).clear(photo);
            photo.setVisibility(View.GONE);
        }
    }

    /** A product photo, or the burger/drink illustration; greyed out when unavailable. */
    public static void productImage(ImageView view, @Nullable String url, @Nullable String category, boolean available) {
        int fallback = category != null && category.toLowerCase(java.util.Locale.ROOT).contains("drink") ? R.drawable.ic_drink : R.drawable.ic_burger;
        if (url != null && !url.isEmpty()) {
            Glide.with(view).load(imageAddress(url)).placeholder(fallback).error(fallback).fitCenter().into(view);
        } else {
            Glide.with(view).clear(view);
            view.setImageResource(fallback);
        }
        if (available) {
            view.clearColorFilter();
            view.setAlpha(1f);
        } else {
            ColorMatrix m = new ColorMatrix();
            m.setSaturation(0.15f);
            view.setColorFilter(new ColorMatrixColorFilter(m));
            view.setAlpha(0.6f);
        }
    }

    /** "/images/x.png" is a photo served by the backend: put the backend's address in front. */
    public static String imageAddress(String url) {
        if (!url.startsWith("/")) return url;
        android.net.Uri api = android.net.Uri.parse(com.minuteburger.go.BuildConfig.API_BASE_URL);
        return api.getScheme() + "://" + api.getEncodedAuthority() + url;
    }

    public static String text(TextView v) {
        return v.getText() == null ? "" : v.getText().toString().trim();
    }
}
