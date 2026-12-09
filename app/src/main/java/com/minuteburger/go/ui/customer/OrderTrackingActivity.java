package com.minuteburger.go.ui.customer;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.StatusChange;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.Views;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

/** Track Order: the four-step timeline, refreshed every 15 seconds while open. */
public class OrderTrackingActivity extends BaseActivity {
    public static final String EXTRA_ID = "order_id";
    private static final String[] STATUSES = {"pending", "confirmed", "preparing", "ready_for_pickup"};
    private static final long POLL_MS = 15_000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable poll = this::load;
    private long orderId;
    private SwipeRefreshLayout refresh;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_order_tracking);
        topBar().title(R.string.track_order).back(this);
        bottomInset(findViewById(R.id.scroll));
        orderId = getIntent().getLongExtra(EXTRA_ID, 0);
        refresh = findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::load);
    }

    @Override
    protected void onResume() {
        super.onResume();
        load();
    }

    @Override
    protected void onPause() {
        handler.removeCallbacks(poll);
        super.onPause();
    }

    private void load() {
        handler.removeCallbacks(poll);
        ApiClient.api().order(orderId).enqueue(new ApiCallback<Order>(this) {
            @Override protected void onSuccess(Order order) { show(order); }
            @Override protected void onError(ApiError error) {
                if (error.status != 0) super.onError(error); // stay quiet when briefly offline
            }
            @Override protected void onDone() {
                refresh.setRefreshing(false);
                handler.postDelayed(poll, POLL_MS);
            }
        });
    }

    private void show(Order order) {
        ((TextView) findViewById(R.id.title)).setText(Format.orderTitle(order.orderNumber));
        Ui.statusPill(findViewById(R.id.status), order.status);
        Views.orderItems(findViewById(R.id.items), order.items);
        ((TextView) findViewById(R.id.total)).setText(Format.money(order.total));

        LinearLayout steps = findViewById(R.id.steps);
        steps.removeAllViews();
        String[] titles = {getString(R.string.status_pending), getString(R.string.status_confirmed), getString(R.string.status_preparing), getString(R.string.status_ready)};
        String[] bodies = {getString(R.string.step_pending), getString(R.string.step_confirmed), getString(R.string.step_preparing), getString(R.string.step_ready)};
        int current = 0;
        for (int i = 0; i < STATUSES.length; i++) if (STATUSES[i].equals(order.status)) current = i;
        boolean finished = current == STATUSES.length - 1;

        for (int i = 0; i < STATUSES.length; i++) {
            View step = LayoutInflater.from(this).inflate(R.layout.item_status_step, steps, false);
            ImageView dot = step.findViewById(R.id.dot);
            View line = step.findViewById(R.id.line);
            TextView title = step.findViewById(R.id.step_title);
            TextView body = step.findViewById(R.id.step_body);
            title.setText(titles[i]);
            String at = changedAt(order, STATUSES[i]);
            body.setText(at == null ? bodies[i] : bodies[i] + " · " + at);

            boolean done = i < current || (i == current && finished);
            if (done) {
                dot.setBackgroundResource(R.drawable.bg_circle_primary);
                dot.setImageResource(R.drawable.ic_check);
                dot.setColorFilter(Ui.color(this, R.color.deep));
            } else if (i == current) {
                dot.setBackgroundResource(R.drawable.bg_badge_accent);
                dot.setImageResource(STATUSES[i].equals("preparing") ? R.drawable.ic_flame : R.drawable.ic_clock);
                dot.setColorFilter(Ui.color(this, R.color.white));
            } else {
                dot.setBackgroundResource(R.drawable.bg_circle_outline);
                dot.setImageDrawable(null);
                title.setTextColor(Ui.color(this, R.color.muted));
            }
            line.setBackgroundColor(Ui.color(this, i < current ? R.color.primary : R.color.border));
            line.setVisibility(i == STATUSES.length - 1 ? View.INVISIBLE : View.VISIBLE);
            steps.addView(step);
        }
    }

    @Nullable
    private static String changedAt(Order order, String status) {
        for (StatusChange change : order.history) {
            if (status.equals(change.toStatus)) {
                String when = Format.when(change.changedAt);
                int dot = when.indexOf("· ");
                return dot >= 0 ? when.substring(dot + 2) : when;
            }
        }
        return null;
    }
}
