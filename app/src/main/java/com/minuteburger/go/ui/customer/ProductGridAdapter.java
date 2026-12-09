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
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

import java.util.ArrayList;
import java.util.List;

/** Home's menu grid. Unavailable items stay visible, greyed, with no add button. */
public class ProductGridAdapter extends RecyclerView.Adapter<ProductGridAdapter.Holder> {
    public interface Listener {
        void onOpen(Product product);
        void onAdd(Product product);
    }

    private final List<Product> products = new ArrayList<>();
    private final Listener listener;

    public ProductGridAdapter(Listener listener) { this.listener = listener; }

    public void submit(List<Product> list) {
        products.clear();
        products.addAll(list);
        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public Holder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        return new Holder(LayoutInflater.from(parent.getContext()).inflate(R.layout.item_product_card, parent, false));
    }

    @Override
    public void onBindViewHolder(@NonNull Holder h, int position) {
        Product p = products.get(position);
        Ui.productImage(h.image, p.imageUrl, p.category, p.isAvailable);
        h.name.setText(p.name);
        h.price.setText(Format.money(p.price));
        h.price.setTextColor(Ui.color(h.itemView.getContext(), p.isAvailable ? R.color.text : R.color.muted));
        h.unavailable.setVisibility(p.isAvailable ? View.GONE : View.VISIBLE);
        h.add.setEnabled(p.isAvailable);
        h.add.setBackgroundResource(p.isAvailable ? R.drawable.bg_circle_primary : R.drawable.bg_circle_outline);
        h.add.setImageTintList(android.content.res.ColorStateList.valueOf(Ui.color(h.itemView.getContext(), p.isAvailable ? R.color.on_primary : R.color.muted)));
        h.add.setAlpha(p.isAvailable ? 1f : 0.5f);
        h.add.setOnClickListener(v -> listener.onAdd(p));
        h.itemView.setOnClickListener(v -> listener.onOpen(p));
    }

    @Override public int getItemCount() { return products.size(); }

    static class Holder extends RecyclerView.ViewHolder {
        final ImageView image;
        final TextView name, price, unavailable;
        final ImageButton add;

        Holder(View v) {
            super(v);
            image = v.findViewById(R.id.image);
            name = v.findViewById(R.id.name);
            price = v.findViewById(R.id.price);
            unavailable = v.findViewById(R.id.unavailable);
            add = v.findViewById(R.id.add);
        }
    }
}
