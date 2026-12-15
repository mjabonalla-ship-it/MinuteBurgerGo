package com.minuteburger.go.ui.admin;

import android.content.Intent;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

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
import com.minuteburger.go.api.model.Dashboard;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.TabsActivity;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.ui.shared.OrderAdapter;
import com.minuteburger.go.ui.staff.OrderDetailActivity;
import com.minuteburger.go.ui.staff.Stats;
import com.minuteburger.go.util.Format;

/** Admin Dashboard: totals, quick links and the latest orders. */
public class DashboardFragment extends Fragment {
    private OrderAdapter adapter;
    private SwipeRefreshLayout refresh;
    private View statOrders, statProducts, statUnavailable, empty;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_dashboard, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        User user = App.session().user();
        TabsActivity tabs = (TabsActivity) requireActivity();
        new TopBar(view.findViewById(R.id.top_bar))
                .subtitle(getString(R.string.hi_name, Format.firstName(user == null ? null : user.fullName)))
                .title(R.string.dashboard)
                .avatar(user, v -> tabs.selectTab(R.id.tab_profile));

        statOrders = view.findViewById(R.id.stat_orders);
        statProducts = view.findViewById(R.id.stat_products);
        statUnavailable = view.findViewById(R.id.stat_unavailable);
        Stats.style(statOrders, R.drawable.bg_stat_primary, R.color.on_primary, R.color.on_primary, getString(R.string.total_orders));
        Stats.style(statProducts, R.drawable.bg_card_plain, R.color.primary, R.color.muted, getString(R.string.total_products));
        Stats.style(statUnavailable, R.drawable.bg_stat_deep, R.color.white, R.color.card, getString(R.string.unavailable_items));

        view.findViewById(R.id.link_products).setOnClickListener(v -> tabs.selectTab(R.id.tab_products));
        view.findViewById(R.id.link_orders).setOnClickListener(v -> tabs.selectTab(R.id.tab_orders));
        view.findViewById(R.id.view_all).setOnClickListener(v -> tabs.selectTab(R.id.tab_orders));
        statUnavailable.setOnClickListener(v -> tabs.selectTab(R.id.tab_products));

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

    private void load() {
        refresh.setRefreshing(true);
        ApiClient.api().dashboard().enqueue(new ApiCallback<Dashboard>(this) {
            @Override protected void onSuccess(Dashboard d) {
                Stats.value(statOrders, d.totalOrders);
                Stats.value(statProducts, d.totalProducts);
                Stats.value(statUnavailable, d.unavailableItems);
                View v = requireView();
                ((TextView) v.findViewById(R.id.link_products_count)).setText(getString(R.string.n_items, d.totalProducts));
                ((TextView) v.findViewById(R.id.link_orders_count)).setText(getString(R.string.n_total, d.totalOrders));
                adapter.submit(d.latestOrders);
                empty.setVisibility(d.latestOrders.isEmpty() ? View.VISIBLE : View.GONE);
            }
            @Override protected void onDone() { refresh.setRefreshing(false); }
        });
    }
}
