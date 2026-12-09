package com.minuteburger.go.ui.admin;

import androidx.fragment.app.Fragment;

import com.minuteburger.go.R;
import com.minuteburger.go.ui.TabsActivity;
import com.minuteburger.go.ui.shared.OrdersFragment;
import com.minuteburger.go.ui.shared.ProfileFragment;

/** Admin home: Dashboard, Products, Orders, Profile. */
public class AdminMainActivity extends TabsActivity {
    @Override protected int menu() { return R.menu.menu_admin; }

    @Override
    protected Fragment createTab(int itemId) {
        if (itemId == R.id.tab_products) return new AdminProductsFragment();
        if (itemId == R.id.tab_orders) return OrdersFragment.forRole(OrdersFragment.MODE_ADMIN);
        if (itemId == R.id.tab_profile) return new ProfileFragment();
        return new DashboardFragment();
    }
}
