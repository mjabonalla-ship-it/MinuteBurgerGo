package com.minuteburger.go.ui.customer;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.minuteburger.go.R;
import com.minuteburger.go.api.model.CartLine;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

import java.util.ArrayList;
import java.util.List;

public class CartAdapter extends RecyclerView.Adapter<CartAdapter.Holder> {
    public interface Listener {
        void onQuantity(CartLine line, int quantity);
        void onRemove(CartLine line);
    }

    private final List<CartLine> lines = new ArrayList<>();
    private final Listener listener;

    public CartAdapter(Listener listener) { this.listener = listener; }

    public void submit(List<CartLine> list) {
        lines.clear();
        lines.addAll(list);
        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public Holder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        return new Holder(LayoutInflater.from(parent.getContext()).inflate(R.layout.item_cart_line, parent, false));
    }

    @Override
    public void onBindViewHolder(@NonNull Holder h, int position) {
        CartLine line = lines.get(position);
        Ui.productImage(h.image, line.imageUrl, null, line.isAvailable);
        h.name.setText(line.name);
        h.each.setText(h.itemView.getContext().getString(R.string.each, Format.money(line.unitPrice)));
        h.quantity.setText(String.valueOf(line.quantity));
        h.total.setText(Format.money(line.lineTotal));
        h.stepper.setVisibility(line.isAvailable ? View.VISIBLE : View.GONE);
        h.unavailable.setVisibility(line.isAvailable ? View.GONE : View.VISIBLE);
        h.total.setAlpha(line.isAvailable ? 1f : 0.5f);
        h.minus.setEnabled(line.quantity > 1);
        h.minus.setAlpha(line.quantity > 1 ? 1f : 0.4f);
        h.plus.setEnabled(line.quantity < 99);
        h.minus.setOnClickListener(v -> listener.onQuantity(line, line.quantity - 1));
        h.plus.setOnClickListener(v -> listener.onQuantity(line, line.quantity + 1));
        h.remove.setOnClickListener(v -> listener.onRemove(line));
    }

    @Override public int getItemCount() { return lines.size(); }

    static class Holder extends RecyclerView.ViewHolder {
        final ImageView image;
        final TextView name, each, quantity, total, unavailable;
        final ImageButton minus, plus, remove;
        final View stepper;

        Holder(View v) {
            super(v);
            image = v.findViewById(R.id.image);
            name = v.findViewById(R.id.name);
            each = v.findViewById(R.id.each);
            quantity = v.findViewById(R.id.quantity);
            total = v.findViewById(R.id.line_total);
            unavailable = v.findViewById(R.id.unavailable);
            minus = v.findViewById(R.id.minus);
            plus = v.findViewById(R.id.plus);
            remove = v.findViewById(R.id.remove);
            stepper = v.findViewById(R.id.stepper);
        }
    }
}
