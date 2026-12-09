package com.minuteburger.go.ui.auth;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;

import androidx.annotation.Nullable;
import androidx.core.splashscreen.SplashScreen;

import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.Router;

/** Splash: checks the saved session, then opens the right home or Login. */
public class SplashActivity extends BaseActivity {

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_splash);
        pulse(R.id.dot1, 0);
        pulse(R.id.dot2, 150);
        pulse(R.id.dot3, 300);
        new Handler(Looper.getMainLooper()).postDelayed(this::route, 700);
    }

    private void route() {
        if (!session().isSignedIn()) {
            Router.login(this);
            return;
        }
        // Reload the user: their role or name may have changed since last time.
        ApiClient.api().me().enqueue(new ApiCallback<User>(this) {
            @Override protected void onSuccess(User user) {
                session().saveUser(user);
                Router.home(SplashActivity.this, user);
            }

            @Override protected void onError(ApiError error) {
                User saved = user();
                if (error.status == 0 && saved != null) Router.home(SplashActivity.this, saved); // offline: keep going
                else Router.login(SplashActivity.this);
            }
        });
    }

    private void pulse(int id, long delay) {
        View dot = findViewById(id);
        ObjectAnimator a = ObjectAnimator.ofFloat(dot, View.ALPHA, 1f, 0.3f);
        a.setDuration(450);
        a.setStartDelay(delay);
        a.setRepeatCount(ValueAnimator.INFINITE);
        a.setRepeatMode(ValueAnimator.REVERSE);
        a.start();
    }
}
