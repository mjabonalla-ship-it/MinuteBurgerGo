package com.minuteburger.go.ui.customer;

import android.content.Intent;
import android.os.Bundle;
import android.view.animation.OvershootInterpolator;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.Nullable;

import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.StoreSettings;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.TabsActivity;
import com.minuteburger.go.ui.Views;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.SystemBars;

/** Order Placed: the order number and what happens next. */
public class OrderConfirmationActivity extends BaseActivity {
    public static final String EXTRA_ID = "order_id";
    private long orderId;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_order_confirmation);
        SystemBars.top(findViewById(R.id.root));
        bottomInset(findViewById(R.id.root));
        orderId = getIntent().getLongExtra(EXTRA_ID, 0);

        User user = user();
        ((TextView) findViewById(R.id.thanks)).setText(getString(R.string.thanks_queue, Format.firstName(user == null ? null : user.fullName)));
        findViewById(R.id.check).setScaleX(0.4f);
        findViewById(R.id.check).setScaleY(0.4f);
        findViewById(R.id.check).animate().scaleX(1f).scaleY(1f).setDuration(450).setInterpolator(new OvershootInterpolator()).start();

        findViewById(R.id.track).setOnClickListener(v -> {
            startActivity(new Intent(this, OrderTrackingActivity.class).putExtra(OrderTrackingActivity.EXTRA_ID, orderId));
            finish();
        });
        findViewById(R.id.home).setOnClickListener(v -> goHome());
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { goHome(); }
        });

        ApiClient.api().order(orderId).enqueue(new ApiCallback<Order>(this) {
            @Override protected void onSuccess(Order order) {
                ((TextView) findViewById(R.id.order_number)).setText(getString(R.string.hash_number, order.orderNumber));
            }
        });
        ApiClient.api().store().enqueue(new ApiCallback<StoreSettings>(this) {
            @Override protected void onSuccess(StoreSettings s) { details(s); }
            @Override protected void onError(ApiError error) { details(null); }
        });
    }

    private void details(@Nullable StoreSettings s) {
        LinearLayout details = findViewById(R.id.details);
        details.removeAllViews();
        Views.infoRow(details, R.drawable.ic_pin, getString(R.string.pickup), getString(R.string.in_store_pickup));
        Views.infoRow(details, R.drawable.ic_clock, getString(R.string.estimated_time),
                s == null ? getString(R.string.ready_soon) : getString(R.string.ready_in_about, s.prepMinutes));
        Views.infoRow(details, R.drawable.ic_cash, getString(R.string.payment), getString(R.string.cash_upon_pickup));
    }

    private void goHome() {
        startActivity(new Intent(this, CustomerMainActivity.class)
                .putExtra(TabsActivity.EXTRA_TAB, R.id.tab_home)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        finish();
    }
}
