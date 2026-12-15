package com.minuteburger.go.ui;

import androidx.activity.ComponentActivity;
import android.view.View;
import android.widget.TextView;

import androidx.annotation.Nullable;

import com.minuteburger.go.R;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.util.SystemBars;
import com.minuteburger.go.util.Ui;

/** Fills an included view_top_bar: title, optional greeting, back button and avatar. */
public final class TopBar {
    private final View root;
    private final TextView title;
    private final TextView subtitle;

    public TopBar(View root) {
        this.root = root;
        title = root.findViewById(R.id.top_bar_title);
        subtitle = root.findViewById(R.id.top_bar_subtitle);
        SystemBars.top(root.findViewById(R.id.top_bar_content));
    }

    public TopBar title(CharSequence text) {
        title.setText(text);
        return this;
    }

    public TopBar title(int res) {
        title.setText(res);
        return this;
    }

    /** The small line above the title, e.g. "Hi, Alex!". */
    public TopBar subtitle(@Nullable CharSequence text) {
        subtitle.setText(text);
        subtitle.setVisibility(text == null ? View.GONE : View.VISIBLE);
        return this;
    }

    public TopBar back(ComponentActivity activity) {
        View back = root.findViewById(R.id.top_bar_back);
        back.setVisibility(View.VISIBLE);
        back.setOnClickListener(v -> activity.getOnBackPressedDispatcher().onBackPressed());
        return this;
    }

    public TopBar avatar(@Nullable User user, @Nullable View.OnClickListener onClick) {
        View avatar = root.findViewById(R.id.top_bar_avatar);
        avatar.setVisibility(View.VISIBLE);
        Ui.avatar(avatar, user);
        avatar.setOnClickListener(onClick);
        return this;
    }
}
