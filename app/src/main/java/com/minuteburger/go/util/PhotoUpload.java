package com.minuteburger.go.util;

import android.app.Activity;
import android.content.ContentResolver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;

import com.minuteburger.go.R;
import com.minuteburger.go.api.ApiCallback;
import com.minuteburger.go.api.ApiClient;
import com.minuteburger.go.api.model.UploadResult;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

import okhttp3.MediaType;
import okhttp3.MultipartBody;
import okhttp3.RequestBody;

/**
 * Uploads a photo picked from the phone. It's resized on the phone first
 * (longest side 1600 px, turned upright from the camera's EXIF), so it
 * stays well under the server's 5 MB limit and uploads quickly.
 */
public final class PhotoUpload {
    private PhotoUpload() {}

    private static final int MAX_SIDE = 1600;
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();

    /** Calls onUrl with the stored photo's path, or shows why it failed; onDone runs either way. */
    public static void upload(Activity activity, Uri uri, Consumer<String> onUrl, Runnable onDone) {
        ContentResolver resolver = activity.getContentResolver();
        WORKER.execute(() -> {
            MultipartBody.Part part;
            try {
                part = prepare(resolver, uri);
            } catch (IOException | RuntimeException e) {
                activity.runOnUiThread(() -> {
                    Ui.toast(activity, activity.getString(R.string.photo_unreadable));
                    onDone.run();
                });
                return;
            }
            ApiClient.api().uploadImage(part).enqueue(new ApiCallback<UploadResult>(activity) {
                @Override protected void onSuccess(UploadResult result) { onUrl.accept(result.url); }
                @Override protected void onDone() { onDone.run(); }
            });
        });
    }

    private static MultipartBody.Part prepare(ContentResolver resolver, Uri uri) throws IOException {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        try (InputStream in = resolver.openInputStream(uri)) { BitmapFactory.decodeStream(in, null, bounds); }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw new IOException("not an image");

        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = 1;
        while (Math.max(bounds.outWidth, bounds.outHeight) / (options.inSampleSize * 2) >= MAX_SIDE) options.inSampleSize *= 2;
        Bitmap bitmap;
        try (InputStream in = resolver.openInputStream(uri)) { bitmap = BitmapFactory.decodeStream(in, null, options); }
        if (bitmap == null) throw new IOException("not an image");

        bitmap = upright(resolver, uri, bitmap);
        float scale = Math.min(1f, (float) MAX_SIDE / Math.max(bitmap.getWidth(), bitmap.getHeight()));
        if (scale < 1f) {
            bitmap = Bitmap.createScaledBitmap(bitmap, Math.round(bitmap.getWidth() * scale), Math.round(bitmap.getHeight() * scale), true);
        }

        // Keep transparency (cut-out product photos) as PNG; everything else as JPEG.
        boolean png = bitmap.hasAlpha();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(png ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 85, out);
        if (out.size() > MAX_BYTES) {
            out.reset();
            png = false;
            bitmap.compress(Bitmap.CompressFormat.JPEG, 80, out);
        }
        String type = png ? "image/png" : "image/jpeg";
        RequestBody body = RequestBody.create(out.toByteArray(), MediaType.get(type));
        return MultipartBody.Part.createFormData("file", png ? "photo.png" : "photo.jpg", body);
    }

    private static Bitmap upright(ContentResolver resolver, Uri uri, Bitmap bitmap) {
        int degrees = 0;
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in != null) {
                int o = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
                if (o == ExifInterface.ORIENTATION_ROTATE_90) degrees = 90;
                else if (o == ExifInterface.ORIENTATION_ROTATE_180) degrees = 180;
                else if (o == ExifInterface.ORIENTATION_ROTATE_270) degrees = 270;
            }
        } catch (IOException | RuntimeException ignored) {
            // No EXIF (PNG, screenshots): already upright.
        }
        if (degrees == 0) return bitmap;
        Matrix m = new Matrix();
        m.postRotate(degrees);
        return Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), m, true);
    }
}
