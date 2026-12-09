package com.minuteburger.go.ui.customer;

import android.content.Intent;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.model.Cart;
import com.minuteburger.go.api.model.CartLine;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.ui.TopBar;
import com.minuteburger.go.util.Format;

/** My Cart, with the empty state when there's nothing in it. */
public class CartFragment extends Fragment {
    private CartAdapter adapter;
    private SwipeRefreshLayout refresh;
    private View empty, actionBar, unavailableNote, checkout;
    private TextView subtotal, pickupFee, total;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        return inflater.inflate(R.layout.fragment_cart, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        new TopBar(view.findViewById(R.id.top_bar)).title(R.string.my_cart);
        refresh = view.findViewById(R.id.refresh);
        refresh.setColorSchemeResources(R.color.primary);
        refresh.setOnRefreshListener(this::load);
        empty = view.findViewById(R.id.empty);
        actionBar = view.findViewById(R.id.action_bar);
        unavailableNote = view.findViewById(R.id.unavailable_note);
        checkout = view.findViewById(R.id.checkout);
        subtotal = view.findViewById(R.id.subtotal);
        pickupFee = view.findViewById(R.id.pickup_fee);
        total = view.findViewById(R.id.total);

        adapter = new CartAdapter(new CartAdapter.Listener() {
            @Override public void onQuantity(CartLine line, int quantity) { setQuantity(line, quantity); }
            @Override public void onRemove(CartLine line) { remove(line); }
        });
        RecyclerView list = view.findViewById(R.id.lines);
        list.setLayoutManager(new LinearLayoutManager(requireContext()));
        list.setAdapter(adapter);

        view.findViewById(R.id.browse).setOnClickListener(v -> main().selectTab(R.id.tab_home));
        checkout.setOnClickListener(v -> startActivity(new Intent(requireContext(), CheckoutActivity.class)));
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    private CustomerMainActivity main() {
        return (CustomerMainActivity) requireActivity();
    }

    private void load() {
        refresh.setRefreshing(true);
        ApiClient.api().cart().enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart cart) { show(cart); }
            @Override protected void onDone() { refresh.setRefreshing(false); }
        });
    }

    private void show(Cart cart) {
        main().setCart(cart);
        boolean isEmpty = cart.items.isEmpty();
        empty.setVisibility(isEmpty ? View.VISIBLE : View.GONE);
        refresh.setVisibility(isEmpty ? View.GONE : View.VISIBLE);
        actionBar.setVisibility(isEmpty ? View.GONE : View.VISIBLE);
        adapter.submit(cart.items);
        subtotal.setText(Format.money(cart.subtotal));
        pickupFee.setText(Format.isZero(cart.pickupFee) ? getString(R.string.free) : Format.money(cart.pickupFee));
        total.setText(Format.money(cart.total));
        unavailableNote.setVisibility(cart.hasUnavailableItems ? View.VISIBLE : View.GONE);
        checkout.setEnabled(!cart.hasUnavailableItems && cart.itemCount > 0);
    }

    private void setQuantity(CartLine line, int quantity) {
        if (quantity < 1 || quantity > 99) return;
        ApiClient.api().setCartQuantity(line.productId, new Requests.Quantity(quantity)).enqueue(new ApiCallback<Cart>(this) {
            @Override protected void onSuccess(Cart cart) { show(cart); }
        });
    }

    private void remove(CartLine line) {
        ApiClient.api().removeFromCart(line.productId).enqueue(new ApiCallback<Void>(this) {
            @Override protected void onSuccess(Void body) { load(); }
        });
    }
}
