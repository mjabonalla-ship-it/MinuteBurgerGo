package com.minuteburger.go.ui.admin;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.gson.JsonObject;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Category;
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.util.Ui;

import java.util.List;

import retrofit2.Call;

/** Admin Products: search, filter, switch availability, edit, delete, add. */
public class AdminProductsFragment extends Fragment {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private AdminProductAdapter adapter;
    private SwipeRefreshLayout refresh;
    private ChipGroup chips;
    private EditText search;
    @Nullable private Integer categoryId;
    @Nullable private Call<List<Product>> pending;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_admin_products, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        new TopBar(view.findViewById(R.id.top_bar)).title(R.string.tab_products);
        refresh = view.findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::load);
        chips = view.findViewById(R.id.categories);
        search = view.findViewById(R.id.search);

        adapter = new AdminProductAdapter(new AdminProductAdapter.Listener() {
            @Override public void onToggle(Product p, boolean available) { setAvailable(p, available); }
            @Override public void onEdit(Product p) { open(p.id); }
            @Override public void onDelete(Product p) { confirmDelete(p); }
        });
        RecyclerView list = view.findViewById(R.id.list);
        list.setLayoutManager(new LinearLayoutManager(requireContext()));
        list.setAdapter(adapter);
        view.findViewById(R.id.add).setOnClickListener(v -> open(0));

        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void afterTextChanged(Editable s) {
                handler.removeCallbacksAndMessages(null);
                handler.postDelayed(AdminProductsFragment.this::load, 350);
            }
        });
        loadCategories();
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    @Override
    public void onDestroyView() {
        handler.removeCallbacksAndMessages(null);
        if (pending != null) pending.cancel();
        super.onDestroyView();
    }

    private void open(long productId) {
        startActivity(new Intent(requireContext(), ProductFormActivity.class).putExtra(ProductFormActivity.EXTRA_ID, productId));
    }

    private void loadCategories() {
        ApiClient.api().categories().enqueue(new ApiCallback<List<Category>>(this) {
            @Override protected void onSuccess(List<Category> list) {
                chips.removeAllViews();
                addChip(getString(R.string.all), null).setChecked(true);
                for (Category c : list) addChip(c.name, c.id);
                chips.setOnCheckedStateChangeListener((group, ids) -> {
                    Chip chip = ids.isEmpty() ? null : group.findViewById(ids.get(0));
                    categoryId = chip == null ? null : (Integer) chip.getTag();
                    load();
                });
            }
        });
    }

    private Chip addChip(String text, @Nullable Integer id) {
        Chip chip = new Chip(requireContext());
        chip.setId(View.generateViewId());
        chip.setText(text);
        chip.setTag(id);
        chip.setCheckable(true);
        chips.addView(chip);
        return chip;
    }

    private void load() {
        if (pending != null) pending.cancel();
        String q = Ui.text(search);
        refresh.setRefreshing(true);
        pending = ApiClient.api().products(categoryId, null, q.isEmpty() ? null : q);
        pending.enqueue(new ApiCallback<List<Product>>(this) {
            @Override protected void onSuccess(List<Product> list) { adapter.submit(list); }
            @Override protected void onDone() { refresh.setRefreshing(false); }
        });
    }

    private void setAvailable(Product p, boolean available) {
        JsonObject changes = new JsonObject();
        changes.addProperty("isAvailable", available);
        ApiClient.api().updateProduct(p.id, changes).enqueue(new ApiCallback<Product>(this) {
            @Override protected void onSuccess(Product updated) {
                Ui.toast(requireContext(), getString(updated.isAvailable ? R.string.now_available : R.string.now_unavailable, updated.name));
                load();
            }
            @Override protected void onError(ApiError error) {
                super.onError(error);
                load();
            }
        });
    }

    private void confirmDelete(Product p) {
        new MaterialAlertDialogBuilder(requireContext())
                .setTitle(R.string.delete_product)
                .setMessage(getString(R.string.delete_product_body, p.name))
                .setNegativeButton(R.string.cancel, null)
                .setPositiveButton(R.string.delete, (d, w) ->
                        ApiClient.api().deleteProduct(p.id).enqueue(new ApiCallback<Void>(this) {
                            @Override protected void onSuccess(Void body) {
                                Ui.toast(requireContext(), getString(R.string.deleted, p.name));
                                load();
                            }
                        }))
                .show();
    }
}
