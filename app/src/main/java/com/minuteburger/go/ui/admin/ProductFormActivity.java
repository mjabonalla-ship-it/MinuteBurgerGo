package com.minuteburger.go.ui.admin;

import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.Nullable;

import com.bumptech.glide.Glide;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.android.material.materialswitch.MaterialSwitch;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.ApiError;
import com.minuteburger.go.api.model.Category;
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.ui.BaseActivity;
import com.minuteburger.go.ui.shared.Dialogs;
import com.minuteburger.go.util.Format;
import com.minuteburger.go.util.PhotoUpload;
import com.minuteburger.go.util.Ui;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import retrofit2.Call;

/** Add Product (no id) and Edit Product. */
public class ProductFormActivity extends BaseActivity {
    public static final String EXTRA_ID = "product_id";

    private long productId;
    @Nullable private Product original;
    private final List<Category> categories = new ArrayList<>();
    @Nullable private Integer categoryId;
    @Nullable private String imageUrl;
    private final ActivityResultLauncher<PickVisualMediaRequest> pickPhoto =
            registerForActivityResult(new ActivityResultContracts.PickVisualMedia(), this::onPhotoPicked);

    private EditText name, description, price;
    private TextView category;
    private MaterialSwitch available;
    private MaterialButton save;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_product_form);
        productId = getIntent().getLongExtra(EXTRA_ID, 0);
        topBar().title(productId == 0 ? R.string.add_product : R.string.edit_product).back(this);
        bottomInset(findViewById(R.id.action_bar));

        name = findViewById(R.id.name);
        description = findViewById(R.id.description);
        price = findViewById(R.id.price);
        category = findViewById(R.id.category);
        available = findViewById(R.id.available);
        save = findViewById(R.id.save);
        category.setOnClickListener(v -> pickCategory());
        findViewById(R.id.photo).setOnClickListener(v -> Dialogs.photoChoices(this, R.string.product_photo, imageUrl != null,
                () -> pickPhoto.launch(Dialogs.imagesOnly()), () -> {
                    imageUrl = null;
                    showPhoto();
                }));
        save.setOnClickListener(v -> save());
        showPhoto();

        ApiClient.api().categories().enqueue(new ApiCallback<List<Category>>(this) {
            @Override protected void onSuccess(List<Category> list) {
                categories.clear();
                categories.addAll(list);
                showCategory();
            }
        });
        if (productId != 0) {
            save.setEnabled(false);
            ApiClient.api().product(productId).enqueue(new ApiCallback<Product>(this) {
                @Override protected void onSuccess(Product p) { fill(p); }
                @Override protected void onError(ApiError error) {
                    super.onError(error);
                    finish();
                }
            });
        }
    }

    private void fill(Product p) {
        original = p;
        name.setText(p.name);
        description.setText(p.description);
        price.setText(p.price);
        available.setChecked(p.isAvailable);
        categoryId = p.categoryId;
        imageUrl = p.imageUrl;
        showCategory();
        showPhoto();
        save.setEnabled(true);
    }

    private void showCategory() {
        for (Category c : categories) if (categoryId != null && c.id == categoryId) category.setText(c.name);
    }

    /** A photo picked from the phone: upload it now, save it with the product. */
    private void onPhotoPicked(@Nullable Uri uri) {
        if (uri == null) return;
        TextView title = findViewById(R.id.photo_title);
        title.setText(R.string.uploading);
        save.setEnabled(false);
        PhotoUpload.upload(this, uri, url -> imageUrl = url, () -> {
            showPhoto();
            save.setEnabled(productId == 0 || original != null);
        });
    }

    private void showPhoto() {
        ImageView image = findViewById(R.id.photo_image);
        TextView title = findViewById(R.id.photo_title);
        TextView hint = findViewById(R.id.photo_hint);
        if (imageUrl != null) {
            image.setImageTintList(null);
            Ui.productImage(image, imageUrl, original == null ? null : original.category, true);
            title.setText(R.string.change_photo);
            title.setTextColor(Ui.color(this, R.color.primary));
            hint.setVisibility(View.GONE);
        } else {
            Glide.with(image).clear(image);
            image.setImageResource(R.drawable.ic_camera);
            image.setImageTintList(ColorStateList.valueOf(Ui.color(this, R.color.text)));
            title.setText(R.string.add_product_photo);
            title.setTextColor(Ui.color(this, R.color.text));
            hint.setVisibility(View.VISIBLE);
        }
    }

    private void pickCategory() {
        if (categories.isEmpty()) return;
        String[] names = new String[categories.size()];
        int checked = -1;
        for (int i = 0; i < categories.size(); i++) {
            names[i] = categories.get(i).name;
            if (categoryId != null && categories.get(i).id == categoryId) checked = i;
        }
        new MaterialAlertDialogBuilder(this)
                .setTitle(R.string.category)
                .setSingleChoiceItems(names, checked, (d, which) -> {
                    categoryId = categories.get(which).id;
                    category.setText(names[which]);
                    category.setError(null);
                    d.dismiss();
                })
                .show();
    }

    private void save() {
        String n = Ui.text(name), desc = Ui.text(description), amount = Format.plainAmount(Ui.text(price));
        boolean ok = true;
        if (n.isEmpty()) { name.setError(getString(R.string.error_required)); ok = false; }
        if (!amount.matches("^\\d{1,8}(\\.\\d{1,2})?$")) { price.setError(getString(R.string.error_price)); ok = false; }
        if (categoryId == null) { category.setError(getString(R.string.error_category)); ok = false; }
        if (!ok) return;

        JsonObject body = new JsonObject();
        if (original == null) {
            body.addProperty("name", n);
            body.addProperty("price", amount);
            body.addProperty("categoryId", categoryId);
            body.addProperty("isAvailable", available.isChecked());
            if (!desc.isEmpty()) body.addProperty("description", desc);
            if (imageUrl != null) body.addProperty("imageUrl", imageUrl);
        } else {
            // Only what changed.
            if (!n.equals(original.name)) body.addProperty("name", n);
            if (new BigDecimal(amount).compareTo(new BigDecimal(original.price)) != 0) body.addProperty("price", amount);
            if (categoryId != original.categoryId) body.addProperty("categoryId", categoryId);
            if (available.isChecked() != original.isAvailable) body.addProperty("isAvailable", available.isChecked());
            String oldDesc = original.description == null ? "" : original.description;
            if (!desc.equals(oldDesc)) {
                if (desc.isEmpty()) body.add("description", JsonNull.INSTANCE); else body.addProperty("description", desc);
            }
            if (imageUrl == null ? original.imageUrl != null : !imageUrl.equals(original.imageUrl)) {
                if (imageUrl == null) body.add("imageUrl", JsonNull.INSTANCE); else body.addProperty("imageUrl", imageUrl);
            }
            if (body.size() == 0) { finish(); return; }
        }

        save.setEnabled(false);
        Call<Product> call = original == null
                ? ApiClient.api().createProduct(body)
                : ApiClient.api().updateProduct(productId, body);
        call.enqueue(new ApiCallback<Product>(this) {
            @Override protected void onSuccess(Product p) {
                Ui.toast(ProductFormActivity.this, getString(R.string.product_saved, p.name));
                finish();
            }
            @Override protected void onDone() { save.setEnabled(true); }
        });
    }
}
