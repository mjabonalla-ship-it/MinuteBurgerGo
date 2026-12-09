package com.minuteburger.go;

import android.app.Application;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.data.Session;
import com.minuteburger.go.ui.auth.LoginActivity;

public class App extends Application {
    private static Session session;

    @Override
    public void onCreate() {
        super.onCreate();
        session = new Session(this);
        ApiClient.init(session, this::onSessionExpired);
    }

    public static Session session() { return session; }

    /** The refresh token was rejected (expired, revoked or reused): back to Login. */
    private void onSessionExpired() {
        new Handler(Looper.getMainLooper()).post(() -> {
            Toast.makeText(this, R.string.session_expired, Toast.LENGTH_LONG).show();
            Intent intent = new Intent(this, LoginActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            startActivity(intent);
        });
    }
}
