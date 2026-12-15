package com.minuteburger.go.ui.customer;

import android.content.Intent;
import android.os.Bundle;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Cart;
import com.minuteburger.go.api.model.CartLine;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.StoreSettings;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.Views;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

/** Checkout: in-store pickup, cash on pickup. Place Order turns the cart into an order. */
public class CheckoutActivity extends BaseActivity {
    private MaterialButton placeOrder;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_checkout);
        topBar().title(R.string.checkout).back(this);
        bottomInset(findViewById(R.id.action_bar));
        placeOrder = findViewById(R.id.place_order);
        placeOrder.setEnabled(false);
        placeOrder.setOnClickListener(v -> place());

        User user = user();
        LinearLayout customer = findViewById(R.id.customer);
        if (user != null) {
            Views.infoRow(customer, R.drawable.ic_profile, null, user.fullName);
            Views.infoRow(customer, R.drawable.ic_phone, null, user.phone == null ? getString(R.string.no_phone) : user.phone);
            Views.infoRow(customer, R.drawable.ic_mail, null, user.email);
        }

        ApiClient.api().store().enqueue(new ApiCallback<StoreSettings>(this) {
            @Override protected void onSuccess(StoreSettings s) {
                ((TextView) findViewById(R.id.pickup_detail)).setText(getString(R.string.pickup_detail, s.storeName, s.prepMinutes));
            }
        });
        ApiClient.api().cart().enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart cart) { show(cart); }
        });
    }

    private void show(Cart cart) {
        LinearLayout lines = findViewById(R.id.summary_lines);
        lines.removeAllViews();
        for (CartLine line : cart.items) {
            if (line.isAvailable) Views.summaryLine(lines, line.name + " ×" + line.quantity, Format.money(line.lineTotal));
        }
        if (!Format.isZero(cart.pickupFee)) Views.summaryLine(lines, getString(R.string.pickup_fee), Format.money(cart.pickupFee));
        ((TextView) findViewById(R.id.total)).setText(Format.money(cart.total));
        placeOrder.setEnabled(cart.itemCount > 0 && !cart.hasUnavailableItems);
    }

    private void place() {
        placeOrder.setEnabled(false);
        String notes = Ui.text((EditText) findViewById(R.id.notes));
        ApiClient.api().placeOrder(new Requests.PlaceOrder(notes.isEmpty() ? null : notes)).enqueue(new ApiCallback<Order>(this) {
            @Override protected void onSuccess(Order order) {
                startActivity(new Intent(CheckoutActivity.this, OrderConfirmationActivity.class)
                        .putExtra(OrderConfirmationActivity.EXTRA_ID, order.id));
                finish();
            }

            @Override protected void onError(ApiError error) {
                if (error.is("CART_EMPTY") || error.is("ITEMS_UNAVAILABLE")) {
                    new MaterialAlertDialogBuilder(CheckoutActivity.this)
                            .setTitle(R.string.cant_place_order)
                            .setMessage(error.message)
                            .setPositiveButton(R.string.back_to_cart, (d, w) -> finish())
                            .setCancelable(false)
                            .show();
                } else {
                    super.onError(error);
                    placeOrder.setEnabled(true);
                }
            }
        });
    }
}
