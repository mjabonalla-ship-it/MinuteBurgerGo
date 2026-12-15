package com.minuteburger.go.ui.staff;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.minuteburger.go.App;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.OrderPage;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.TabsActivity;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.ui.shared.OrderAdapter;
import com.minuteburger.go.util.Format;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Order Desk: counts per status and the incoming queue, refreshed every 20 seconds. */
public class EmployeeHomeFragment extends Fragment {
    private static final long POLL_MS = 20_000;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable poll = this::load;
    private OrderAdapter adapter;
    private SwipeRefreshLayout refresh;
    private View statNew, statPreparing, statReady, empty;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_employee_home, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        User user = App.session().user();
        new TopBar(view.findViewById(R.id.top_bar))
                .subtitle(getString(R.string.hi_name, Format.firstName(user == null ? null : user.fullName)))
                .title(R.string.order_desk)
                .avatar(user, v -> ((TabsActivity) requireActivity()).selectTab(R.id.tab_profile));

        statNew = view.findViewById(R.id.stat_new);
        statPreparing = view.findViewById(R.id.stat_preparing);
        statReady = view.findViewById(R.id.stat_ready);
        Stats.style(statNew, R.drawable.bg_stat_primary, R.color.on_primary, R.color.on_primary, getString(R.string.new_orders));
        Stats.style(statPreparing, R.drawable.bg_stat_deep, R.color.secondary, R.color.card, getString(R.string.status_preparing));
        Stats.style(statReady, R.drawable.bg_card_plain, R.color.text, R.color.muted, getString(R.string.status_ready));
        View.OnClickListener toOrders = v -> ((TabsActivity) requireActivity()).selectTab(R.id.tab_orders);
        statNew.setOnClickListener(toOrders);
        statPreparing.setOnClickListener(toOrders);
        statReady.setOnClickListener(toOrders);

        empty = view.findViewById(R.id.empty);
        refresh = view.findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::load);
        adapter = new OrderAdapter(true, o -> startActivity(
                new Intent(requireContext(), OrderDetailActivity.class).putExtra(OrderDetailActivity.EXTRA_ID, o.id)));
        RecyclerView list = view.findViewById(R.id.list);
        list.setLayoutManager(new LinearLayoutManager(requireContext()));
        list.setAdapter(adapter);
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    @Override
    public void onPause() {
        handler.removeCallbacks(poll);
        super.onPause();
    }

    private void load() {
        handler.removeCallbacks(poll);
        ApiClient.api().orderSummary().enqueue(new ApiCallback<Map<String, Integer>>(this) {
            @Override protected void onSuccess(Map<String, Integer> counts) {
                Stats.value(statNew, count(counts, "pending"));
                Stats.value(statPreparing, count(counts, "preparing"));
                Stats.value(statReady, count(counts, "ready_for_pickup"));
            }
            @Override protected void onError(ApiError error) { }
        });
        // Incoming = everything not yet ready: newest first.
        ApiClient.api().orders(null, 50, null).enqueue(new ApiCallback<OrderPage>(this) {
            @Override protected void onSuccess(OrderPage page) {
                List<Order> incoming = new ArrayList<>();
                for (Order o : page.items) if (!"ready_for_pickup".equals(o.status)) incoming.add(o);
                adapter.submit(incoming);
                empty.setVisibility(incoming.isEmpty() ? View.VISIBLE : View.GONE);
            }
            @Override protected void onDone() {
                refresh.setRefreshing(false);
                handler.postDelayed(poll, POLL_MS);
            }
        });
    }

    private static int count(Map<String, Integer> counts, String status) {
        Integer n = counts.get(status);
        return n == null ? 0 : n;
    }
}
