package com.minuteburger.go.ui;

import android.content.Intent;
import android.os.Bundle;

import androidx.annotation.IdRes;
import androidx.annotation.MenuRes;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;

import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.minuteburger.go.R;

/** A role's home: fragments switched by the bottom navigation. */
public abstract class TabsActivity extends BaseActivity {
    /** Intent extra: the tab to open (a menu item id). */
    public static final String EXTRA_TAB = "tab";

    protected BottomNavigationView nav;

    @MenuRes protected abstract int menu();

    protected abstract Fragment createTab(@IdRes int itemId);

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_tabs);
        nav = findViewById(R.id.bottom_nav);
        nav.inflateMenu(menu());
        nav.setOnItemSelectedListener(item -> {
            show(item.getItemId());
            return true;
        });
        nav.setOnItemReselectedListener(item -> { });
        if (savedInstanceState == null) {
            selectTab(getIntent().getIntExtra(EXTRA_TAB, nav.getMenu().getItem(0).getItemId()));
        }
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        int tab = intent.getIntExtra(EXTRA_TAB, 0);
        if (tab != 0) selectTab(tab);
    }

    public void selectTab(@IdRes int itemId) {
        if (nav.getSelectedItemId() == itemId) show(itemId);
        else nav.setSelectedItemId(itemId);
    }

    private void show(@IdRes int itemId) {
        getSupportFragmentManager().beginTransaction()
                .setCustomAnimations(android.R.anim.fade_in, android.R.anim.fade_out)
                .replace(R.id.tab_container, createTab(itemId))
                .commit();
    }
}
