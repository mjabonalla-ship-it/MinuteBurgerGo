package com.minuteburger.go.ui.staff;

import android.view.View;
import android.widget.TextView;

import androidx.annotation.ColorRes;
import androidx.annotation.DrawableRes;

import com.minuteburger.go.R;
import com.minuteburger.go.util.Ui;

/** Fills a view_stat card. */
public final class Stats {
    private Stats() {}

    public static void style(View card, @DrawableRes int background, @ColorRes int valueColor, @ColorRes int labelColor, String label) {
        card.setBackgroundResource(background);
        TextView value = card.findViewById(R.id.stat_value);
        TextView text = card.findViewById(R.id.stat_label);
        value.setTextColor(Ui.color(card.getContext(), valueColor));
        text.setTextColor(Ui.color(card.getContext(), labelColor));
        text.setText(label);
    }

    public static void value(View card, int value) {
        ((TextView) card.findViewById(R.id.stat_value)).setText(String.valueOf(value));
    }
}
