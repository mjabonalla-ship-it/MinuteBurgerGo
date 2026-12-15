package com.minuteburger.go.ui.customer;

import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.view.View;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;

import com.google.android.material.button.MaterialButton;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Cart;
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.StoreSettings;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.SystemBars;
import com.minuteburger.go.util.Ui;

/** Product detail, available or unavailable. */
public class ProductActivity extends BaseActivity {
    public static final String EXTRA_ID = "product_id";

    private long productId;
    private int quantity = 1;
    private int inCart;
    @Nullable private Product product;
    private TextView quantityView, status;
    private MaterialButton add;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_product);
        SystemBars.top(findViewById(R.id.hero));
        bottomInset(findViewById(R.id.action_bar));
        productId = getIntent().getLongExtra(EXTRA_ID, 0);

        quantityView = findViewById(R.id.quantity);
        status = findViewById(R.id.status);
        add = findViewById(R.id.add);
        add.setEnabled(false);
        findViewById(R.id.back).setOnClickListener(v -> finish());
        findViewById(R.id.minus).setOnClickListener(v -> setQuantity(quantity - 1));
        findViewById(R.id.plus).setOnClickListener(v -> setQuantity(quantity + 1));
        add.setOnClickListener(v -> addToCart());
        load();
    }

    private void load() {
        ApiClient.api().product(productId).enqueue(new ApiCallback<Product>(this) {
            @Override protected void onSuccess(Product p) { show(p); }
            @Override protected void onError(ApiError error) {
                super.onError(error);
                finish();
            }
        });
        ApiClient.api().cart().enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart cart) { inCart = cart.quantityOf(productId); }
            @Override protected void onError(ApiError error) { }
        });
    }

    private void show(Product p) {
        product = p;
        Ui.productImage((ImageView) findViewById(R.id.image), p.imageUrl, p.category, p.isAvailable);
        ((TextView) findViewById(R.id.category)).setText(p.category);
        ((TextView) findViewById(R.id.name)).setText(p.name);
        TextView price = findViewById(R.id.price);
        price.setText(Format.money(p.price));
        ((TextView) findViewById(R.id.description)).setText(p.description == null ? "" : p.description);

        findViewById(R.id.unavailable_note).setVisibility(p.isAvailable ? View.GONE : View.VISIBLE);
        findViewById(R.id.quantity_row).setVisibility(p.isAvailable ? View.VISIBLE : View.GONE);
        add.setEnabled(p.isAvailable);
        add.setText(p.isAvailable ? R.string.add_to_cart : R.string.unavailable);

        if (p.isAvailable) {
            status.setText(R.string.ready_in_default);
            status.setTextColor(Ui.color(this, R.color.muted));
            status.setBackground(null);
            Drawable clock = ContextCompat.getDrawable(this, R.drawable.ic_clock);
            if (clock != null) {
                clock = clock.mutate();
                int size = Ui.dp(this, 14);
                clock.setBounds(0, 0, size, size);
                clock.setTint(Ui.color(this, R.color.muted));
            }
            status.setCompoundDrawablesRelative(clock, null, null, null);
            ApiClient.api().store().enqueue(new ApiCallback<StoreSettings>(this) {
                @Override protected void onSuccess(StoreSettings s) {
                    status.setText(getString(R.string.ready_in, s.prepMinutes));
                }
                @Override protected void onError(ApiError error) { }
            });
        } else {
            Ui.pill(status, getString(R.string.unavailable), R.color.muted, R.color.white);
        }
    }

    private void setQuantity(int value) {
        int max = Math.max(1, 99 - inCart);
        quantity = Math.max(1, Math.min(max, value));
        quantityView.setText(String.valueOf(quantity));
    }

    private void addToCart() {
        if (product == null) return;
        add.setEnabled(false);
        int newQuantity = Math.min(99, inCart + quantity);
        ApiClient.api().setCartQuantity(productId, new Requests.Quantity(newQuantity)).enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart cart) {
                Ui.toast(ProductActivity.this, getString(R.string.added_to_cart, product.name));
                finish();
            }
            @Override protected void onError(ApiError error) {
                super.onError(error);
                add.setEnabled(true);
            }
        });
    }
}
