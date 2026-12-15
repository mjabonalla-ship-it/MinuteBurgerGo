package com.minuteburger.go.ui.shared;

import android.net.Uri;
import android.os.Bundle;
import android.util.Patterns;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.EditText;
import android.widget.TextView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.AuthResponse;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.StoreSettings;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.util.PhotoUpload;
import com.minuteburger.go.util.Ui;

import java.util.Objects;

/** Edit Profile for every role: name, email, phone and photo; password in a dialog. */
public class EditProfileActivity extends BaseActivity {
    private EditText fullName, email, phone;
    private MaterialButton save;
    private User user;
    /** The photo link to save; differs from user.avatarUrl after Change photo. */
    @Nullable private String avatarUrl;
    private final ActivityResultLauncher<PickVisualMediaRequest> pickPhoto =
            registerForActivityResult(new ActivityResultContracts.PickVisualMedia(), this::onPhotoPicked);

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_edit_profile);
        topBar().title(R.string.edit_profile).back(this);
        bottomInset(findViewById(R.id.action_bar));

        user = user();
        if (user == null) { finish(); return; }
        avatarUrl = user.avatarUrl;
        fullName = findViewById(R.id.full_name);
        email = findViewById(R.id.email);
        phone = findViewById(R.id.phone);
        save = findViewById(R.id.save);
        fullName.setText(user.fullName);
        email.setText(user.email);
        phone.setText(user.phone);
        Ui.bigAvatar(findViewById(R.id.avatar), user);

        // Shift and store are set by an admin: shown, not editable here.
        TextView extraLabel = findViewById(R.id.extra_label);
        EditText extra = findViewById(R.id.extra);
        if (user.isEmployee()) {
            extraLabel.setText(R.string.shift_set_by_admin);
            extra.setText(user.shiftLabel);
            extraLabel.setVisibility(View.VISIBLE);
            extra.setVisibility(View.VISIBLE);
        } else if (user.isAdmin()) {
            extraLabel.setText(R.string.store);
            extraLabel.setVisibility(View.VISIBLE);
            extra.setVisibility(View.VISIBLE);
            ApiClient.api().store().enqueue(new ApiCallback<StoreSettings>(this) {
                @Override protected void onSuccess(StoreSettings s) { extra.setText(s.pickupAddress); }
                @Override protected void onError(ApiError error) { }
            });
        }

        View.OnClickListener changePhoto = v -> Dialogs.photoChoices(this, R.string.change_photo, avatarUrl != null,
                () -> pickPhoto.launch(Dialogs.imagesOnly()), () -> setAvatar(null));
        findViewById(R.id.photo).setOnClickListener(changePhoto);
        findViewById(R.id.change_photo).setOnClickListener(changePhoto);
        findViewById(R.id.change_password).setOnClickListener(v -> changePassword());
        save.setOnClickListener(v -> save());
    }

    /** A photo picked from the phone: upload it now, save it with Save Changes. */
    private void onPhotoPicked(@Nullable Uri uri) {
        if (uri == null) return;
        TextView link = findViewById(R.id.change_photo);
        link.setText(R.string.uploading);
        save.setEnabled(false);
        PhotoUpload.upload(this, uri, this::setAvatar, () -> {
            link.setText(R.string.change_photo);
            save.setEnabled(true);
        });
    }

    private void setAvatar(@Nullable String url) {
        avatarUrl = url;
        User preview = new User();
        preview.fullName = Ui.text(fullName);
        preview.avatarUrl = url;
        Ui.bigAvatar(findViewById(R.id.avatar), preview);
    }

    private void save() {
        String name = Ui.text(fullName), mail = Ui.text(email), tel = Ui.text(phone);
        boolean ok = true;
        if (name.length() < 2) { fullName.setError(getString(R.string.error_name)); ok = false; }
        if (!Patterns.EMAIL_ADDRESS.matcher(mail).matches()) { email.setError(getString(R.string.error_email)); ok = false; }
        if (!tel.isEmpty() && !tel.matches("^\\+?[\\d\\s()-]{7,20}$")) { phone.setError(getString(R.string.error_phone)); ok = false; }
        if (!ok) return;

        // Send only what changed; JSON null clears the phone or the photo.
        JsonObject changes = new JsonObject();
        if (!name.equals(user.fullName)) changes.addProperty("fullName", name);
        if (!mail.equalsIgnoreCase(user.email)) changes.addProperty("email", mail);
        if (!tel.equals(user.phone == null ? "" : user.phone)) {
            if (tel.isEmpty()) changes.add("phone", JsonNull.INSTANCE); else changes.addProperty("phone", tel);
        }
        if (!Objects.equals(avatarUrl, user.avatarUrl)) {
            if (avatarUrl == null) changes.add("avatarUrl", JsonNull.INSTANCE); else changes.addProperty("avatarUrl", avatarUrl);
        }
        if (changes.size() == 0) { finish(); return; }

        save.setEnabled(false);
        ApiClient.api().updateMe(changes).enqueue(new ApiCallback<User>(this) {
            @Override protected void onSuccess(User updated) {
                session().saveUser(updated);
                Ui.toast(EditProfileActivity.this, getString(R.string.profile_saved));
                finish();
            }
            @Override protected void onDone() { save.setEnabled(true); }
        });
    }

    private void changePassword() {
        View view = LayoutInflater.from(this).inflate(R.layout.dialog_change_password, null);
        EditText current = view.findViewById(R.id.current);
        EditText next = view.findViewById(R.id.new_password);
        EditText confirm = view.findViewById(R.id.confirm);
        AlertDialog dialog = new MaterialAlertDialogBuilder(this)
                .setTitle(R.string.change_password)
                .setView(view)
                .setNegativeButton(R.string.cancel, null)
                .setPositiveButton(R.string.update, null)
                .show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String cur = current.getText().toString(), pass = next.getText().toString();
            if (cur.isEmpty()) { current.setError(getString(R.string.error_required)); return; }
            if (pass.length() < 8) { next.setError(getString(R.string.error_password_length)); return; }
            if (!pass.equals(confirm.getText().toString())) { confirm.setError(getString(R.string.error_password_match)); return; }
            v.setEnabled(false);
            ApiClient.api().changePassword(new Requests.ChangePassword(cur, pass)).enqueue(new ApiCallback<Void>(this) {
                @Override protected void onSuccess(Void body) {
                    dialog.dismiss();
                    signInAgain(pass);
                }
                @Override protected void onError(ApiError error) {
                    if (error.status == 401) current.setError(getString(R.string.error_current_password));
                    else super.onError(error);
                }
                @Override protected void onDone() { v.setEnabled(true); }
            });
        });
    }

    /** Changing the password signs every device out; sign this one back in with the new password. */
    private void signInAgain(String password) {
        ApiClient.api().signIn(new Requests.Login(user.email, password)).enqueue(new ApiCallback<AuthResponse>(this) {
            @Override protected void onSuccess(AuthResponse auth) {
                session().save(auth);
                Ui.toast(EditProfileActivity.this, getString(R.string.password_changed));
            }
        });
    }
}
