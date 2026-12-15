package com.minuteburger.go.ui.shared;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.minuteburger.go.R;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

import java.util.ArrayList;
import java.util.List;

/** Order cards, optionally with section headers (String rows). */
public class OrderAdapter extends RecyclerView.Adapter<RecyclerView.ViewHolder> {
    public interface Listener { void onOpen(Order order); }

    private static final int HEADER = 0, ORDER = 1;
    private final List<Object> rows = new ArrayList<>();
    private final boolean staffView;
    private final Listener listener;

    /** @param staffView show the customer's name and "View order" (staff screens) */
    public OrderAdapter(boolean staffView, Listener listener) {
        this.staffView = staffView;
        this.listener = listener;
    }

    /** Rows are Order objects and String section headers. */
    public void submit(List<?> list) {
        rows.clear();
        rows.addAll(list);
        notifyDataSetChanged();
    }

    @Override public int getItemViewType(int position) { return rows.get(position) instanceof String ? HEADER : ORDER; }

    @Override public int getItemCount() { return rows.size(); }

    @NonNull
    @Override
    public RecyclerView.ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        LayoutInflater inflater = LayoutInflater.from(parent.getContext());
        if (viewType == HEADER) return new RecyclerView.ViewHolder(inflater.inflate(R.layout.item_section_header, parent, false)) { };
        return new Card(inflater.inflate(R.layout.item_order_card, parent, false));
    }

    @Override
    public void onBindViewHolder(@NonNull RecyclerView.ViewHolder holder, int position) {
        Object row = rows.get(position);
        if (row instanceof String) {
            ((TextView) holder.itemView).setText((String) row);
            return;
        }
        Order o = (Order) row;
        Card c = (Card) holder;
        c.title.setText(Format.orderTitle(o.orderNumber));
        Ui.statusPill(c.status, o.status);
        c.customer.setText(o.contactName);
        c.customer.setVisibility(staffView ? View.VISIBLE : View.GONE);
        c.meta.setText(c.itemView.getContext().getString(R.string.items_when, Format.items(o.itemCount), Format.when(o.placedAt)));
        c.total.setText(Format.money(o.total));
        c.totalLabel.setVisibility(staffView ? View.GONE : View.VISIBLE);
        c.viewOrder.setVisibility(staffView ? View.VISIBLE : View.GONE);
        c.itemView.setOnClickListener(v -> listener.onOpen(o));
    }

    static class Card extends RecyclerView.ViewHolder {
        final TextView title, status, customer, meta, total, totalLabel, viewOrder;

        Card(View v) {
            super(v);
            title = v.findViewById(R.id.title);
            status = v.findViewById(R.id.status);
            customer = v.findViewById(R.id.customer);
            meta = v.findViewById(R.id.meta);
            total = v.findViewById(R.id.total);
            totalLabel = v.findViewById(R.id.total_label);
            viewOrder = v.findViewById(R.id.view_order);
        }
    }
}
