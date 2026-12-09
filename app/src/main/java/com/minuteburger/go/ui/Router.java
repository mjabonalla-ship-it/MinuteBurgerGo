package com.minuteburger.go.ui;

import android.app.Activity;
import android.content.Intent;

import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.admin.AdminMainActivity;
import com.minuteburger.go.ui.auth.LoginActivity;
import com.minuteburger.go.ui.customer.CustomerMainActivity;
import com.minuteburger.go.ui.staff.EmployeeMainActivity;

/** Sends a signed-in user to the home of their role, clearing the back stack. */
public final class Router {
    private Router() {}

    public static void home(Activity from, User user) {
        Class<?> target;
        if (user.isAdmin()) target = AdminMainActivity.class;
        else if (user.isEmployee()) target = EmployeeMainActivity.class;
        else target = CustomerMainActivity.class;
        from.startActivity(new Intent(from, target).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
        from.finish();
    }

    public static void login(Activity from) {
        from.startActivity(new Intent(from, LoginActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
        from.finish();
    }
}
