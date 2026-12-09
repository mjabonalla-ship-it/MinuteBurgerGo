package com.minuteburger.go.ui.auth;

import android.content.Intent;
import android.os.Bundle;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;

import androidx.annotation.Nullable;

import com.google.android.material.button.MaterialButton;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.model.AuthResponse;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.Router;
import com.minuteburger.go.util.SystemBars;
import com.minuteburger.go.util.Ui;

/** One sign-in for every role: the app routes on the role the server returns. */
public class LoginActivity extends BaseActivity {
    private EditText email, password;
    private MaterialButton login;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_login);
        SystemBars.top(findViewById(R.id.header));
        bottomInset(findViewById(R.id.scroll));

        email = findViewById(R.id.email);
        password = findViewById(R.id.password);
        login = findViewById(R.id.login);
        login.setOnClickListener(v -> submit());
        password.setOnEditorActionListener((v, actionId, e) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE) { submit(); return true; }
            return false;
        });
        findViewById(R.id.create_account).setOnClickListener(v -> startActivity(new Intent(this, RegisterActivity.class)));
    }

    private void submit() {
        String mail = Ui.text(email);
        String pass = password.getText().toString();
        if (mail.isEmpty()) { email.setError(getString(R.string.error_required)); return; }
        if (pass.isEmpty()) { password.setError(getString(R.string.error_required)); return; }

        busy(true);
        ApiClient.api().signIn(new Requests.Login(mail, pass)).enqueue(new ApiCallback<AuthResponse>(this) {
            @Override protected void onSuccess(AuthResponse auth) {
                session().save(auth);
                Router.home(LoginActivity.this, auth.user);
            }

            @Override protected void onDone() { busy(false); }
        });
    }

    private void busy(boolean busy) {
        login.setEnabled(!busy);
        login.setText(busy ? R.string.logging_in : R.string.log_in);
    }
}
