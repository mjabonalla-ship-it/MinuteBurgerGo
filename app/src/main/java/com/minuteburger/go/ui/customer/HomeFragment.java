package com.minuteburger.go.ui.customer;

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
import androidx.recyclerview.widget.GridLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.minuteburger.go.App;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.model.Cart;
import com.minuteburger.go.api.model.Category;
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.User;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.Ui;

import java.util.List;

import retrofit2.Call;

/** Home: greeting, search, category chips and the menu grid. */
public class HomeFragment extends Fragment {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private ProductGridAdapter adapter;
    private SwipeRefreshLayout refresh;
    private ChipGroup chips;
    private EditText search;
    private View empty;
    @Nullable private Integer categoryId;
    @Nullable private Call<List<Product>> pending;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_home, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        User user = App.session().user();
        new TopBar(view.findViewById(R.id.top_bar))
                .subtitle(getString(R.string.hi_name, Format.firstName(user == null ? null : user.fullName)))
                .title(R.string.whats_cooking)
                .avatar(user, v -> main().selectTab(R.id.tab_profile));

        refresh = view.findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::loadProducts);
        chips = view.findViewById(R.id.categories);
        empty = view.findViewById(R.id.empty);
        search = view.findViewById(R.id.search);

        adapter = new ProductGridAdapter(new ProductGridAdapter.Listener() {
            @Override public void onOpen(Product p) {
                startActivity(new Intent(requireContext(), ProductActivity.class).putExtra(ProductActivity.EXTRA_ID, p.id));
            }
            @Override public void onAdd(Product p) { addOne(p); }
        });
        RecyclerView grid = view.findViewById(R.id.products);
        grid.setLayoutManager(new GridLayoutManager(requireContext(), 2));
        grid.setAdapter(adapter);

        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void afterTextChanged(Editable s) {
                handler.removeCallbacksAndMessages(null);
                handler.postDelayed(HomeFragment.this::loadProducts, 350);
            }
        });
        view.findViewById(R.id.see_all).setOnClickListener(v -> {
            search.setText("");
            if (chips.getChildCount() > 0) chips.check(chips.getChildAt(0).getId());
        });

        loadCategories();
    }

    @Override
    public void onResume() {
        super.onResume();
        loadProducts();
    }

    @Override
    public void onDestroyView() {
        handler.removeCallbacksAndMessages(null);
        if (pending != null) pending.cancel();
        super.onDestroyView();
    }

    private CustomerMainActivity main() {
        return (CustomerMainActivity) requireActivity();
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
                    loadProducts();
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

    private void loadProducts() {
        if (pending != null) pending.cancel();
        String q = Ui.text(search);
        pending = ApiClient.api().products(categoryId, null, q.isEmpty() ? null : q);
        refresh.setRefreshing(adapter.getItemCount() == 0 || refresh.isRefreshing());
        pending.enqueue(new ApiCallback<List<Product>>(this) {
            @Override protected void onSuccess(List<Product> list) {
                adapter.submit(list);
                empty.setVisibility(list.isEmpty() ? View.VISIBLE : View.GONE);
            }
            @Override protected void onDone() { refresh.setRefreshing(false); }
        });
    }

    /** The + on a card: one more of this item in the cart. */
    private void addOne(Product p) {
        int quantity = Math.min(99, main().quantityInCart(p.id) + 1);
        ApiClient.api().setCartQuantity(p.id, new Requests.Quantity(quantity)).enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart cart) {
                main().setCart(cart);
                Ui.toast(requireContext(), getString(R.string.added_to_cart, p.name));
            }
        });
    }
}
