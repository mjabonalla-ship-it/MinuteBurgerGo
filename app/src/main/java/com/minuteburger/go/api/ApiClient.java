package com.minuteburger.go.api;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.minuteburger.go.BuildConfig;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.Tokens;
import com.minuteburger.go.data.Session;

import android.os.Handler;
import android.os.Looper;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

import okhttp3.Authenticator;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.Route;
import retrofit2.Retrofit;
import retrofit2.converter.gson.GsonConverterFactory;

/**
 * Builds the API with the bearer token on every request. When an access
 * token expires (401), it refreshes once with the stored refresh token and
 * retries; if that fails the session ends and the app returns to Login.
 */
public final class ApiClient {
    private static ApiService api;

    private ApiClient() {}

    public static synchronized void init(Session session, Runnable onSessionExpired) {
        OkHttpClient plain = new OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .build();
        ApiService refreshApi = retrofit(plain).create(ApiService.class);

        OkHttpClient client = plain.newBuilder()
                .addInterceptor(chain -> {
                    Request request = chain.request();
                    String token = session.accessToken();
                    if (token != null && request.header("Authorization") == null) {
                        request = request.newBuilder().header("Authorization", "Bearer " + token).build();
                    }
                    return chain.proceed(request);
                })
                .authenticator(new TokenRefresher(session, refreshApi, onSessionExpired))
                .build();
        api = retrofit(client).create(ApiService.class);
    }

    public static ApiService api() {
        if (api == null) throw new IllegalStateException("ApiClient.init() was not called");
        return api;
    }

    private static Retrofit retrofit(OkHttpClient client) {
        Handler main = new Handler(Looper.getMainLooper());
        return new Retrofit.Builder()
                .baseUrl(BuildConfig.API_BASE_URL)
                .client(client)
                .callbackExecutor(main::post) // results always arrive on the main thread
                .addConverterFactory(GsonConverterFactory.create())
                .build();
    }

    private static final class TokenRefresher implements Authenticator {
        private final Session session;
        private final ApiService refreshApi;
        private final Runnable onSessionExpired;

        TokenRefresher(Session session, ApiService refreshApi, Runnable onSessionExpired) {
            this.session = session;
            this.refreshApi = refreshApi;
            this.onSessionExpired = onSessionExpired;
        }

        @Nullable
        @Override
        public Request authenticate(@Nullable Route route, @NonNull Response response) {
            // Sign-in answers 401 for a wrong password: nothing to refresh there.
            if (response.request().url().encodedPath().contains("/auth/")) return null;
            if (response.priorResponse() != null) return null; // already retried once

            synchronized (this) {
                String current = session.accessToken();
                String sent = response.request().header("Authorization");
                // Another request refreshed while this one waited: retry with the new token.
                if (current != null && sent != null && !sent.equals("Bearer " + current)) {
                    return withToken(response.request(), current);
                }
                String refreshToken = session.refreshToken();
                if (refreshToken == null) return expire();
                try {
                    retrofit2.Response<Tokens> refreshed = refreshApi.refresh(new Requests.Refresh(refreshToken)).execute();
                    Tokens tokens = refreshed.body();
                    if (!refreshed.isSuccessful() || tokens == null) return expire();
                    session.saveTokens(tokens);
                    return withToken(response.request(), tokens.accessToken);
                } catch (IOException e) {
                    return null; // offline: keep the session, the screen shows the error
                }
            }
        }

        private Request expire() {
            if (session.isSignedIn()) {
                session.clear();
                onSessionExpired.run();
            }
            return null;
        }

        private static Request withToken(Request request, String token) {
            return request.newBuilder().header("Authorization", "Bearer " + token).build();
        }
    }
}
