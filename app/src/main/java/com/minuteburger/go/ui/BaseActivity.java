package com.minuteburger.go.ui;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;

import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import com.minuteburger.go.App;
import com.minuteburger.go.R;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.data.Session;
import com.minuteburger.go.util.SystemBars;
import com.minuteburger.go.util.Ui;

/** Edge-to-edge with dark status-bar icons on the yellow top bar. */
public abstract class BaseActivity extends AppCompatActivity {

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        EdgeToEdge.enable(this,
                SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
                SystemBarStyle.light(Ui.color(this, R.color.page), Ui.color(this, R.color.page)));
        super.onCreate(savedInstanceState);
    }

    protected Session session() {
        return App.session();
    }

    @Nullable
    protected User user() {
        return App.session().user();
    }

    protected TopBar topBar() {
        return new TopBar(findViewById(R.id.top_bar));
    }

    /** Keeps a bottom bar (or a scrolling form) above the navigation bar and the keyboard. */
    protected void bottomInset(View view) {
        SystemBars.bottom(view);
    }
}
