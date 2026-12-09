package com.minuteburger.go.ui.shared;

import android.content.Intent;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;

import com.minuteburger.go.App;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.StoreSettings;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.Router;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.ui.Views;
import com.minuteburger.go.util.Ui;

/** Profile for every role; the info card changes with the role. */
public class ProfileFragment extends Fragment {
    @Nullable private StoreSettings store;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_profile, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        new TopBar(view.findViewById(R.id.top_bar)).title(R.string.profile);
        View.OnClickListener edit = v -> startActivity(new Intent(requireContext(), EditProfileActivity.class));
        view.findViewById(R.id.edit_profile).setOnClickListener(edit);
        view.findViewById(R.id.edit_avatar).setOnClickListener(edit);
        view.findViewById(R.id.log_out).setOnClickListener(v -> logOut());
    }

    @Override
    public void onResume() {
        super.onResume();
        User saved = App.session().user();
        if (saved != null) show(saved);
        ApiClient.api().me().enqueue(new ApiCallback<User>(this) {
            @Override protected void onSuccess(User user) {
                App.session().saveUser(user);
                show(user);
            }
            @Override protected void onError(ApiError error) { }
        });
        ApiClient.api().store().enqueue(new ApiCallback<StoreSettings>(this) {
            @Override protected void onSuccess(StoreSettings s) {
                store = s;
                User u = App.session().user();
                if (u != null) show(u);
            }
            @Override protected void onError(ApiError error) { }
        });
    }

    private void show(User user) {
        View view = requireView();
        Ui.bigAvatar(view.findViewById(R.id.avatar), user);
        ((TextView) view.findViewById(R.id.name)).setText(user.fullName);
        TextView role = view.findViewById(R.id.role);
        Ui.pill(role, user.role.isEmpty() ? user.role : Character.toUpperCase(user.role.charAt(0)) + user.role.substring(1), R.color.secondary, R.color.deep);

        LinearLayout info = view.findViewById(R.id.info);
        info.removeAllViews();
        String storeLine = store == null ? null : store.storeName + " · " + store.pickupAddress.replace(store.storeName + " · ", "");
        if (user.isEmployee()) {
            Views.infoRow(info, R.drawable.ic_id, getString(R.string.employee_id), user.employeeCode);
            Views.infoRow(info, R.drawable.ic_mail, getString(R.string.email), user.email);
            Views.infoRow(info, R.drawable.ic_clock, getString(R.string.shift), user.shiftLabel);
        } else if (user.isAdmin()) {
            Views.infoRow(info, R.drawable.ic_mail, getString(R.string.email), user.email);
            Views.infoRow(info, R.drawable.ic_pin, getString(R.string.store), storeLine);
            Views.infoRow(info, R.drawable.ic_shield, getString(R.string.access), getString(R.string.full_access));
        } else {
            Views.infoRow(info, R.drawable.ic_phone, getString(R.string.phone), user.phone);
            Views.infoRow(info, R.drawable.ic_mail, getString(R.string.email), user.email);
            Views.infoRow(info, R.drawable.ic_pin, getString(R.string.pickup_location), store == null ? null : store.pickupAddress);
        }
    }

    /** Revokes the refresh token on the server, then forgets the session here. */
    private void logOut() {
        String refreshToken = App.session().refreshToken();
        if (refreshToken != null) {
            ApiClient.api().revoke(new Requests.Refresh(refreshToken)).enqueue(new retrofit2.Callback<Void>() {
                @Override public void onResponse(@NonNull retrofit2.Call<Void> c, @NonNull retrofit2.Response<Void> r) { }
                @Override public void onFailure(@NonNull retrofit2.Call<Void> c, @NonNull Throwable t) { }
            });
        }
        App.session().clear();
        Router.login(requireActivity());
    }
}
