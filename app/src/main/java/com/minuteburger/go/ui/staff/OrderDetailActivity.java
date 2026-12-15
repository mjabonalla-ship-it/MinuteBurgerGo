package com.minuteburger.go.ui.staff;

import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.content.Intent;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.Views;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

import java.util.Arrays;
import java.util.List;

/**
 * Order Detail for staff. Employees take one step at a time (Confirm Order,
 * Start Preparing, Mark as Ready); admins pick any status from the chips.
 */
public class OrderDetailActivity extends BaseActivity {
    public static final String EXTRA_ID = "order_id";
    private static final List<String> STATUSES = Arrays.asList("pending", "confirmed", "preparing", "ready_for_pickup");

    private long orderId;
    private boolean admin;
    @Nullable private Order order;
    @Nullable private String chosen;
    private int shownStep = -1;

    private SwipeRefreshLayout refresh;
    private MaterialButton next;
    private TextView nextNote;
    private ChipGroup chips;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_order_detail);
        topBar().title(R.string.order).back(this);
        bottomInset(findViewById(R.id.action_bar));
        orderId = getIntent().getLongExtra(EXTRA_ID, 0);
        User user = user();
        admin = user != null && user.isAdmin();

        refresh = findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::load);
        next = findViewById(R.id.next);
        nextNote = findViewById(R.id.next_note);
        chips = findViewById(R.id.status_chips);
        next.setOnClickListener(v -> advance());
        findViewById(R.id.back_to_orders).setOnClickListener(v -> finish());

        findViewById(R.id.admin_section).setVisibility(admin ? View.VISIBLE : View.GONE);
        findViewById(R.id.progress).setVisibility(admin ? View.GONE : View.VISIBLE);
        findViewById(R.id.pickup_section).setVisibility(admin ? View.GONE : View.VISIBLE);
        ((TextView) findViewById(R.id.customer_title)).setText(admin ? R.string.customer_and_pickup : R.string.customer);
        if (admin) {
            String[] labels = {getString(R.string.status_pending), getString(R.string.status_confirmed), getString(R.string.status_preparing), getString(R.string.status_ready_short)};
            for (int i = 0; i < STATUSES.size(); i++) {
                Chip chip = new Chip(this);
                chip.setId(View.generateViewId());
                chip.setText(labels[i]);
                chip.setTag(STATUSES.get(i));
                chip.setCheckable(true);
                chips.addView(chip);
            }
            chips.setOnCheckedStateChangeListener((group, ids) -> {
                chosen = ids.isEmpty() ? null : (String) group.findViewById(ids.get(0)).getTag();
                updateAdminButton();
            });
        }
        load();
    }

    private void load() {
        refresh.setRefreshing(true);
        ApiClient.api().order(orderId).enqueue(new ApiCallback<Order>(this) {
            @Override protected void onSuccess(Order o) { show(o); }
            @Override protected void onError(ApiError error) {
                super.onError(error);
                if (error.status == 404) finish();
            }
            @Override protected void onDone() { refresh.setRefreshing(false); }
        });
    }

    private void show(Order o) {
        order = o;
        topBar().title(getString(R.string.order_number_title, o.orderNumber));
        findViewById(R.id.content).setVisibility(View.VISIBLE);
        findViewById(R.id.action_bar).setVisibility(View.VISIBLE);
        Ui.statusPill(findViewById(R.id.status), o.status);
        ((TextView) findViewById(R.id.placed)).setText(Format.placed(o.placedAt));
        Views.orderItems(findViewById(R.id.items), o.items);
        ((TextView) findViewById(R.id.total)).setText(Format.money(o.total));

        LinearLayout customer = findViewById(R.id.customer);
        customer.removeAllViews();
        Views.infoRow(customer, R.drawable.ic_profile, null, o.contactName);
        View phoneRow = Views.infoRow(customer, R.drawable.ic_phone, null, o.contactPhone);
        if (o.contactPhone != null) {
            phoneRow.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + o.contactPhone))));
        }
        if (o.notes != null) Views.infoRow(customer, R.drawable.ic_orders, getString(R.string.note), o.notes);
        if (admin) {
            Views.infoRow(customer, R.drawable.ic_pin, null, getString(R.string.pickup_payment_line));
        } else {
            LinearLayout pickup = findViewById(R.id.pickup);
            pickup.removeAllViews();
            Views.infoRow(pickup, R.drawable.ic_pin, null, getString(R.string.in_store_pickup));
            Views.infoRow(pickup, R.drawable.ic_cash, null, getString(R.string.cash_upon_pickup));
        }

        int step = STATUSES.indexOf(o.status);
        if (admin) {
            for (int i = 0; i < chips.getChildCount(); i++) {
                Chip chip = (Chip) chips.getChildAt(i);
                chip.setChecked(o.status.equals(chip.getTag()));
            }
            chosen = o.status;
            updateAdminButton();
        } else {
            segments(step);
            employeeButton(o);
        }
        shownStep = step;
    }

    /** The four progress segments; a step forward animates its color (the "Preparing → Ready" motion). */
    private void segments(int step) {
        int[] ids = {R.id.seg1, R.id.seg2, R.id.seg3, R.id.seg4};
        int on = Ui.color(this, R.color.primary), off = Ui.color(this, R.color.border);
        for (int i = 0; i < ids.length; i++) {
            View seg = findViewById(ids[i]);
            GradientDrawable bg = (GradientDrawable) seg.getBackground().mutate();
            int target = i <= step ? on : off;
            boolean animate = shownStep >= 0 && i <= step && i > shownStep;
            if (animate) {
                ValueAnimator anim = ValueAnimator.ofObject(new ArgbEvaluator(), off, on);
                anim.setDuration(400);
                anim.addUpdateListener(a -> bg.setColor((int) a.getAnimatedValue()));
                anim.start();
            } else {
                bg.setColor(target);
            }
        }
    }

    private void employeeButton(Order o) {
        boolean done = "ready_for_pickup".equals(o.status);
        next.setVisibility(done ? View.GONE : View.VISIBLE);
        findViewById(R.id.back_to_orders).setVisibility(done ? View.VISIBLE : View.GONE);
        if (done) {
            nextNote.setText(R.string.all_done_note);
            return;
        }
        String target = o.allowedNextStatuses.isEmpty() ? null : o.allowedNextStatuses.get(0);
        nextNote.setText(getString(R.string.next_status, Format.statusLabel(target)));
        switch (o.status) {
            case "pending": next.setText(R.string.confirm_order); break;
            case "confirmed": next.setText(R.string.start_preparing); break;
            default: next.setText(R.string.mark_as_ready);
        }
        next.setEnabled(target != null);
    }

    private void updateAdminButton() {
        if (order == null) return;
        boolean changed = chosen != null && !chosen.equals(order.status);
        next.setText(R.string.update_status);
        next.setEnabled(changed);
        nextNote.setText(changed ? getString(R.string.set_to, Format.statusLabel(chosen)) : getString(R.string.pick_status));
    }

    private void advance() {
        if (order == null) return;
        String target = admin ? chosen : (order.allowedNextStatuses.isEmpty() ? null : order.allowedNextStatuses.get(0));
        if (target == null) return;
        next.setEnabled(false);
        ApiClient.api().changeStatus(orderId, new Requests.Status(target)).enqueue(new ApiCallback<Order>(this) {
            @Override protected void onSuccess(Order updated) {
                show(updated);
                Ui.toast(OrderDetailActivity.this, getString(R.string.status_now, Format.statusLabel(updated.status)));
            }
            @Override protected void onError(ApiError error) {
                super.onError(error);
                load(); // someone else moved it (409) or the step isn't allowed (422): show what's true now
            }
        });
    }
}
