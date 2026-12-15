package com.minuteburger.go.ui;

import android.view.LayoutInflater;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.DrawableRes;
import androidx.annotation.Nullable;

import com.minuteburger.go.R;
import com.minuteburger.go.api.model.OrderItem;
import com.minuteburger.go.util.Format;

import java.util.List;

/** Builds the repeated rows inside cards. */
public final class Views {
    private Views() {}

    public static View infoRow(LinearLayout parent, @DrawableRes int icon, @Nullable String label, String value) {
        View row = LayoutInflater.from(parent.getContext()).inflate(R.layout.item_info_row, parent, false);
        ((ImageView) row.findViewById(R.id.info_icon)).setImageResource(icon);
        TextView labelView = row.findViewById(R.id.info_label);
        if (label != null) {
            labelView.setText(label);
            labelView.setVisibility(View.VISIBLE);
        }
        ((TextView) row.findViewById(R.id.info_value)).setText(value == null || value.isEmpty() ? "—" : value);
        parent.addView(row);
        return row;
    }

    public static void summaryLine(LinearLayout parent, String name, String amount) {
        View row = LayoutInflater.from(parent.getContext()).inflate(R.layout.item_summary_line, parent, false);
        ((TextView) row.findViewById(R.id.line_name)).setText(name);
        ((TextView) row.findViewById(R.id.line_amount)).setText(amount);
        parent.addView(row);
    }

    /** "Classic Beef Burger ×2   ₱198.00" for each item. */
    public static void orderItems(LinearLayout parent, List<OrderItem> items) {
        parent.removeAllViews();
        for (OrderItem item : items) {
            summaryLine(parent, item.productName + " ×" + item.quantity, Format.money(item.lineTotal));
        }
    }
}
