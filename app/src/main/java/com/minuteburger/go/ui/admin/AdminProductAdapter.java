package com.minuteburger.go.ui.admin;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.google.android.material.materialswitch.MaterialSwitch;
import com.minuteburger.go.R;
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

import java.util.ArrayList;
import java.util.List;

public class AdminProductAdapter extends RecyclerView.Adapter<AdminProductAdapter.Holder> {
    public interface Listener {
        void onToggle(Product product, boolean available);
        void onEdit(Product product);
        void onDelete(Product product);
    }

    private final List<Product> products = new ArrayList<>();
    private final Listener listener;

    public AdminProductAdapter(Listener listener) { this.listener = listener; }

    public void submit(List<Product> list) {
        products.clear();
        products.addAll(list);
        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public Holder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        return new Holder(LayoutInflater.from(parent.getContext()).inflate(R.layout.item_admin_product, parent, false));
    }

    @Override
    public void onBindViewHolder(@NonNull Holder h, int position) {
        Product p = products.get(position);
        Ui.productImage(h.image, p.imageUrl, p.category, p.isAvailable);
        h.name.setText(p.name);
        h.price.setText(Format.money(p.price));
        h.price.setTextColor(Ui.color(h.itemView.getContext(), p.isAvailable ? R.color.text : R.color.danger));
        h.available.setOnCheckedChangeListener(null);
        h.available.setChecked(p.isAvailable);
        h.label.setText(p.isAvailable ? R.string.available : R.string.unavailable);
        h.available.setOnCheckedChangeListener((b, checked) -> listener.onToggle(p, checked));
        h.edit.setOnClickListener(v -> listener.onEdit(p));
        h.itemView.setOnClickListener(v -> listener.onEdit(p));
        h.delete.setOnClickListener(v -> listener.onDelete(p));
    }

    @Override public int getItemCount() { return products.size(); }

    static class Holder extends RecyclerView.ViewHolder {
        final ImageView image;
        final TextView name, price, label;
        final MaterialSwitch available;
        final ImageButton edit, delete;

        Holder(View v) {
            super(v);
            image = v.findViewById(R.id.image);
            name = v.findViewById(R.id.name);
            price = v.findViewById(R.id.price);
            label = v.findViewById(R.id.available_label);
            available = v.findViewById(R.id.available);
            edit = v.findViewById(R.id.edit);
            delete = v.findViewById(R.id.delete);
        }
    }
}
