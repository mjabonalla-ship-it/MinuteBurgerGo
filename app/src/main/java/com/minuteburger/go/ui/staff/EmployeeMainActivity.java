package com.minuteburger.go.ui.staff;

import androidx.fragment.app.Fragment;

import com.minuteburger.go.R;
import com.minuteburger.go.ui.TabsActivity;
import com.minuteburger.go.ui.shared.OrdersFragment;
import com.minuteburger.go.ui.shared.ProfileFragment;

/** Employee home: Order Desk, Orders, Profile. */
public class EmployeeMainActivity extends TabsActivity {
    @Override protected int menu() { return R.menu.menu_employee; }

    @Override
    protected Fragment createTab(int itemId) {
        if (itemId == R.id.tab_orders) return OrdersFragment.forRole(OrdersFragment.MODE_EMPLOYEE);
        if (itemId == R.id.tab_profile) return new ProfileFragment();
        return new EmployeeHomeFragment();
    }
}
