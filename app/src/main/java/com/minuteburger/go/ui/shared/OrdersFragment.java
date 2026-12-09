package com.minuteburger.go.ui.shared;

import android.content.Intent;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.OrderPage;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.ui.customer.OrderTrackingActivity;
import com.minuteburger.go.ui.staff.OrderDetailActivity;
import com.minuteburger.go.util.Format;

import java.util.ArrayList;
import java.util.List;

import retrofit2.Call;

/**
 * Order lists for every role:
 * customer "My Orders" (All / Active / Past), employee "Orders" (one status
 * tab at a time), admin "All Orders" (All or one status). Newest first, with
 * more loaded as you scroll.
 */
public class OrdersFragment extends Fragment {
    public static final String MODE_CUSTOMER = "customer", MODE_EMPLOYEE = "employee", MODE_ADMIN = "admin";
    private static final String ARG_MODE = "mode";
    private static final int PAGE = 30;
    private static final String[] STATUSES = {"pending", "confirmed", "preparing", "ready_for_pickup"};

    private String mode;
    /** Customer: "all", "active", "past". Staff: a status, or null for all (admin). */
    @Nullable private String filter;
    private final List<Order> loaded = new ArrayList<>();
    @Nullable private Long nextCursor;
    private boolean loading;
    @Nullable private Call<OrderPage> pending;

    private OrderAdapter adapter;
    private SwipeRefreshLayout refresh;
    private View empty;

    public static OrdersFragment forRole(String mode) {
        OrdersFragment f = new OrdersFragment();
        Bundle args = new Bundle();
        args.putString(ARG_MODE, mode);
        f.setArguments(args);
        return f;
    }

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_orders, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        mode = requireArguments().getString(ARG_MODE, MODE_CUSTOMER);
        int title = MODE_CUSTOMER.equals(mode) ? R.string.my_orders : MODE_ADMIN.equals(mode) ? R.string.all_orders : R.string.orders;
        new TopBar(view.findViewById(R.id.top_bar)).title(title);

        refresh = view.findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::reload);
        empty = view.findViewById(R.id.empty);

        adapter = new OrderAdapter(!MODE_CUSTOMER.equals(mode), this::open);
        RecyclerView list = view.findViewById(R.id.list);
        LinearLayoutManager layout = new LinearLayoutManager(requireContext());
        list.setLayoutManager(layout);
        list.setAdapter(adapter);
        list.addOnScrollListener(new RecyclerView.OnScrollListener() {
            @Override public void onScrolled(@NonNull RecyclerView rv, int dx, int dy) {
                if (dy > 0 && layout.findLastVisibleItemPosition() >= adapter.getItemCount() - 4) loadMore();
            }
        });

        ChipGroup chips = view.findViewById(R.id.filters);
        if (MODE_CUSTOMER.equals(mode)) {
            addChip(chips, getString(R.string.all), "all");
            addChip(chips, getString(R.string.active), "active");
            addChip(chips, getString(R.string.past), "past");
            filter = "all";
        } else {
            if (MODE_ADMIN.equals(mode)) addChip(chips, getString(R.string.all), null);
            addChip(chips, getString(R.string.status_pending), "pending");
            addChip(chips, getString(R.string.status_confirmed), "confirmed");
            addChip(chips, getString(R.string.status_preparing), "preparing");
            addChip(chips, getString(R.string.status_ready_short), "ready_for_pickup");
            filter = MODE_ADMIN.equals(mode) ? null : "pending";
        }
        ((Chip) chips.getChildAt(0)).setChecked(true);
        chips.setOnCheckedStateChangeListener((group, ids) -> {
            if (ids.isEmpty()) return;
            filter = (String) group.findViewById(ids.get(0)).getTag();
            reload();
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        reload();
    }

    @Override
    public void onDestroyView() {
        if (pending != null) pending.cancel();
        super.onDestroyView();
    }

    private void addChip(ChipGroup group, String text, @Nullable String tag) {
        Chip chip = new Chip(requireContext());
        chip.setId(View.generateViewId());
        chip.setText(text);
        chip.setTag(tag);
        chip.setCheckable(true);
        group.addView(chip);
    }

    private void open(Order order) {
        Class<?> target = MODE_CUSTOMER.equals(mode) ? OrderTrackingActivity.class : OrderDetailActivity.class;
        startActivity(new Intent(requireContext(), target).putExtra("order_id", order.id));
    }

    private void reload() {
        if (pending != null) pending.cancel();
        loading = false;
        loaded.clear();
        nextCursor = null;
        refresh.setRefreshing(true);
        fetch();
    }

    private void loadMore() {
        if (!loading && nextCursor != null) fetch();
    }

    private void fetch() {
        loading = true;
        String status = MODE_CUSTOMER.equals(mode) ? null : filter;
        pending = ApiClient.api().orders(status, PAGE, nextCursor);
        pending.enqueue(new ApiCallback<OrderPage>(this) {
            @Override protected void onSuccess(OrderPage page) {
                loaded.addAll(page.items);
                nextCursor = page.nextCursor;
                render();
            }
            @Override protected void onDone() {
                loading = false;
                refresh.setRefreshing(false);
            }
        });
    }

    private void render() {
        List<Object> rows = new ArrayList<>();
        if (MODE_CUSTOMER.equals(mode)) {
            List<Order> active = new ArrayList<>(), past = new ArrayList<>();
            for (Order o : loaded) ("ready_for_pickup".equals(o.status) ? past : active).add(o);
            boolean all = "all".equals(filter);
            if ((all || "active".equals(filter)) && !active.isEmpty()) {
                if (all) rows.add(getString(R.string.active));
                rows.addAll(active);
            }
            if ((all || "past".equals(filter)) && !past.isEmpty()) {
                if (all) rows.add(getString(R.string.past));
                rows.addAll(past);
            }
        } else {
            if (filter != null) {
                String label = Format.statusLabel(filter);
                rows.add(loaded.isEmpty() ? label : label + " · " + loaded.size() + (nextCursor != null ? "+" : ""));
            }
            rows.addAll(loaded);
        }
        adapter.submit(rows);
        boolean none = loaded.isEmpty() || rows.isEmpty() || (rows.size() == 1 && rows.get(0) instanceof String);
        empty.setVisibility(none ? View.VISIBLE : View.GONE);
        // Customers filter Active/Past on the phone: keep loading until there's something to show.
        if (MODE_CUSTOMER.equals(mode) && none && nextCursor != null) loadMore();
    }

    /** All statuses, for screens that need them. */
    public static String[] statuses() { return STATUSES.clone(); }
}
