package com.minuteburger.go.api;

import android.app.Activity;
import android.content.Context;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.fragment.app.Fragment;

import java.lang.ref.WeakReference;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

/**
 * A Retrofit callback for screens: runs on the main thread, skips the result
 * when the screen is gone, and turns failures into an ApiError (shown as a
 * toast unless onError is overridden).
 */
public abstract class ApiCallback<T> implements Callback<T> {
    private final WeakReference<Object> owner;

    /** @param owner the Activity or Fragment that made the call */
    protected ApiCallback(Object owner) {
        this.owner = new WeakReference<>(owner);
    }

    protected abstract void onSuccess(T body);

    protected void onError(ApiError error) {
        Context context = context();
        if (context != null) Toast.makeText(context, error.message, Toast.LENGTH_LONG).show();
    }

    /** After success or error. */
    protected void onDone() {}

    @Override
    public final void onResponse(@NonNull Call<T> call, @NonNull Response<T> response) {
        if (!alive()) return;
        if (response.isSuccessful()) onSuccess(response.body());
        else onError(ApiError.from(response));
        onDone();
    }

    @Override
    public final void onFailure(@NonNull Call<T> call, @NonNull Throwable t) {
        if (call.isCanceled() || !alive()) return;
        onError(ApiError.network(t));
        onDone();
    }

    protected Context context() {
        Object o = owner.get();
        if (o instanceof Activity) return (Activity) o;
        if (o instanceof Fragment) return ((Fragment) o).getContext();
        return null;
    }

    private boolean alive() {
        Object o = owner.get();
        if (o instanceof Activity) return !((Activity) o).isFinishing() && !((Activity) o).isDestroyed();
        if (o instanceof Fragment) return ((Fragment) o).isAdded() && ((Fragment) o).getView() != null;
        return o != null;
    }
}
