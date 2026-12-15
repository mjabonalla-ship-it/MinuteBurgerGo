package com.minuteburger.go.data;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.annotation.Nullable;

import com.google.gson.Gson;
import com.minuteburger.go.api.model.AuthResponse;
import com.minuteburger.go.api.model.Tokens;
import com.minuteburger.go.api.model.User;

/**
 * The signed-in user and their tokens, in app-private preferences.
 * Access tokens last 15 minutes; the refresh token keeps the user signed in.
 */
public class Session {
    private static final String PREFS = "session";
    private final SharedPreferences prefs;
    private final Gson gson = new Gson();

    public Session(Context context) {
        prefs = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public boolean isSignedIn() { return refreshToken() != null; }

    @Nullable public String accessToken() { return prefs.getString("access", null); }

    @Nullable public String refreshToken() { return prefs.getString("refresh", null); }

    @Nullable
    public User user() {
        String json = prefs.getString("user", null);
        return json == null ? null : gson.fromJson(json, User.class);
    }

    public void save(AuthResponse auth) {
        prefs.edit()
                .putString("access", auth.tokens.accessToken)
                .putString("refresh", auth.tokens.refreshToken)
                .putString("user", gson.toJson(auth.user))
                .apply();
    }

    /** commit(), not apply(): a refreshed token must be on disk before the retried request. */
    @android.annotation.SuppressLint("ApplySharedPref")
    public synchronized void saveTokens(Tokens tokens) {
        prefs.edit().putString("access", tokens.accessToken).putString("refresh", tokens.refreshToken).commit();
    }

    public void saveUser(User user) {
        prefs.edit().putString("user", gson.toJson(user)).apply();
    }

    @android.annotation.SuppressLint("ApplySharedPref")
    public void clear() {
        prefs.edit().clear().commit();
    }
}
