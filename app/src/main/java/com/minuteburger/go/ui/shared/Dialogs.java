package com.minuteburger.go.ui.shared;

import android.content.Context;

import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.StringRes;

import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.minuteburger.go.R;

/** Small dialogs shared by Edit Profile and the product form. */
public final class Dialogs {
    private Dialogs() {}

    /** The system photo picker, images only. Needs no storage permission. */
    public static PickVisualMediaRequest imagesOnly() {
        return new PickVisualMediaRequest.Builder()
                .setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE)
                .build();
    }

    /** No photo yet: open the gallery. A photo already: choose a new one or remove it. */
    public static void photoChoices(Context context, @StringRes int title, boolean hasPhoto, Runnable choose, Runnable remove) {
        if (!hasPhoto) {
            choose.run();
            return;
        }
        String[] items = {context.getString(R.string.choose_photo), context.getString(R.string.remove_photo)};
        new MaterialAlertDialogBuilder(context)
                .setTitle(title)
                .setItems(items, (d, which) -> (which == 0 ? choose : remove).run())
                .show();
    }
}
