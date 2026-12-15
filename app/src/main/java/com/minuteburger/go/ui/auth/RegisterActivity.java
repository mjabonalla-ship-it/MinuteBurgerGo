package com.minuteburger.go.ui.auth;

import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.util.Patterns;
import android.widget.EditText;
import android.widget.TextView;

import androidx.annotation.Nullable;

import com.google.android.material.button.MaterialButton;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.model.AuthResponse;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.Router;
import com.minuteburger.go.util.Ui;

/** Customer sign-up. Staff accounts are made by an admin. */
public class RegisterActivity extends BaseActivity {
    private EditText fullName, email, phone, password, confirm;
    private MaterialButton create;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_register);
        topBar().title(R.string.create_account).back(this);
        bottomInset(findViewById(R.id.scroll));

        fullName = findViewById(R.id.full_name);
        email = findViewById(R.id.email);
        phone = findViewById(R.id.phone);
        password = findViewById(R.id.password);
        confirm = findViewById(R.id.confirm_password);
        create = findViewById(R.id.create_account);
        create.setOnClickListener(v -> submit());

        TextView goLogin = findViewById(R.id.go_login);
        SpannableStringBuilder s = new SpannableStringBuilder(getString(R.string.have_account)).append(' ');
        int start = s.length();
        s.append(getString(R.string.log_in_link));
        s.setSpan(new ForegroundColorSpan(Ui.color(this, R.color.primary)), start, s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        goLogin.setText(s);
        goLogin.setOnClickListener(v -> finish());
    }

    private void submit() {
        String name = Ui.text(fullName), mail = Ui.text(email), tel = Ui.text(phone);
        String pass = password.getText().toString();
        boolean ok = true;
        if (name.length() < 2) { fullName.setError(getString(R.string.error_name)); ok = false; }
        if (!Patterns.EMAIL_ADDRESS.matcher(mail).matches()) { email.setError(getString(R.string.error_email)); ok = false; }
        if (!tel.isEmpty() && !tel.matches("^\\+?[\\d\\s()-]{7,20}$")) { phone.setError(getString(R.string.error_phone)); ok = false; }
        if (pass.length() < 8) { password.setError(getString(R.string.error_password_length)); ok = false; }
        if (!pass.equals(confirm.getText().toString())) { confirm.setError(getString(R.string.error_password_match)); ok = false; }
        if (!ok) return;

        create.setEnabled(false);
        Requests.Register body = new Requests.Register(name, mail, tel.isEmpty() ? null : tel, pass);
        ApiClient.api().register(body).enqueue(new ApiCallback<AuthResponse>(this) {
            @Override protected void onSuccess(AuthResponse auth) {
                session().save(auth);
                Router.home(RegisterActivity.this, auth.user);
            }

            @Override protected void onDone() { create.setEnabled(true); }
        });
    }
}
