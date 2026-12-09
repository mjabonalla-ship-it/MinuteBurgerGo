package com.minuteburger.go.ui.customer;

import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;

import com.google.android.material.badge.BadgeDrawable;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Cart;
import com.minuteburger.go.ui.TabsActivity;
import com.minuteburger.go.ui.shared.OrdersFragment;
import com.minuteburger.go.ui.shared.ProfileFragment;
import com.minuteburger.go.util.Ui;

/** Customer home: Home, Cart, Orders, Profile. Keeps the cart badge current. */
public class CustomerMainActivity extends TabsActivity {
    @Nullable private Cart cart;

    @Override protected int menu() { return R.menu.menu_customer; }

    @Override
    protected Fragment createTab(int itemId) {
        if (itemId == R.id.tab_cart) return new CartFragment();
        if (itemId == R.id.tab_orders) return OrdersFragment.forRole(OrdersFragment.MODE_CUSTOMER);
        if (itemId == R.id.tab_profile) return new ProfileFragment();
        return new HomeFragment();
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshCart();
    }

    public void refreshCart() {
        ApiClient.api().cart().enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart body) { setCart(body); }
            @Override protected void onError(ApiError error) { /* the badge can wait */ }
        });
    }

    public void setCart(Cart cart) {
        this.cart = cart;
        BadgeDrawable badge = nav.getOrCreateBadge(R.id.tab_cart);
        badge.setBackgroundColor(Ui.color(this, R.color.accent));
        badge.setBadgeTextColor(Ui.color(this, R.color.white));
        badge.setNumber(cart.itemCount);
        badge.setVisible(cart.itemCount > 0);
    }

    public int quantityInCart(long productId) {
        return cart == null ? 0 : cart.quantityOf(productId);
    }
}
