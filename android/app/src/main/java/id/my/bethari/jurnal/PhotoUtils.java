package id.my.bethari.jurnal;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;

/** Kompresi foto dari kamera/galeri sebelum diunggah: maksimal 1280px, JPEG 80. */
public final class PhotoUtils {

    private static final int MAX_DIMENSION = 1280;

    private PhotoUtils() {
    }

    /** Hasil null berarti berkas tidak bisa dibaca sebagai gambar. */
    public static byte[] compress(Context ctx, Uri uri) {
        try {
            return compressInner(ctx, uri);
        } catch (OutOfMemoryError e) {
            return null;
        } catch (Throwable t) {
            return null;
        }
    }

    /** Kompres berkas di direktori milik aplikasi (hasil kamera) tanpa lewat provider. */
    public static byte[] compressFile(File file) {
        try {
            if (file == null || !file.exists() || file.length() == 0) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight);
            Bitmap bitmap = BitmapFactory.decodeFile(file.getAbsolutePath(), opts);
            if (bitmap == null) return null;
            int rotation = rotationFor(file.getAbsolutePath());
            if (rotation != 0) {
                Matrix matrix = new Matrix();
                matrix.postRotate(rotation);
                Bitmap rotated = Bitmap.createBitmap(bitmap, 0, 0,
                        bitmap.getWidth(), bitmap.getHeight(), matrix, true);
                if (rotated != bitmap) bitmap.recycle();
                bitmap = rotated;
            }
            bitmap = scaleDown(bitmap);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, 80, out);
            bitmap.recycle();
            return out.toByteArray();
        } catch (OutOfMemoryError e) {
            return null;
        } catch (Throwable t) {
            return null;
        }
    }

    private static byte[] compressInner(Context ctx, Uri uri) {
        try {
            InputStream boundsIn = ctx.getContentResolver().openInputStream(uri);
            if (boundsIn == null) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeStream(boundsIn, null, bounds);
            boundsIn.close();
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;

            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight);
            InputStream in = ctx.getContentResolver().openInputStream(uri);
            if (in == null) return null;
            Bitmap bitmap = BitmapFactory.decodeStream(in, null, opts);
            in.close();
            if (bitmap == null) return null;

            int rotation = rotationFor(ctx, uri);
            if (rotation != 0) {
                Matrix matrix = new Matrix();
                matrix.postRotate(rotation);
                Bitmap rotated = Bitmap.createBitmap(bitmap, 0, 0,
                        bitmap.getWidth(), bitmap.getHeight(), matrix, true);
                if (rotated != bitmap) bitmap.recycle();
                bitmap = rotated;
            }

            bitmap = scaleDown(bitmap);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, 80, out);
            bitmap.recycle();
            return out.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }

    /** Kompres bitmap hasil kamera yang sudah ada di memori. */
    public static byte[] compress(Bitmap source) {
        Bitmap bitmap = scaleDown(source);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.JPEG, 80, out);
        byte[] bytes = out.toByteArray();
        if (bitmap != source) bitmap.recycle();
        return bytes;
    }

    /** Dekode byte foto menjadi bitmap kecil untuk thumbnail (maks 256px). */
    public static Bitmap thumbnail(byte[] bytes) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
        BitmapFactory.Options opts = new BitmapFactory.Options();
        int w = bounds.outWidth, h = bounds.outHeight;
        int sample = 1;
        while (w / 2 >= 256 || h / 2 >= 256) {
            w /= 2;
            h /= 2;
            sample *= 2;
        }
        opts.inSampleSize = sample;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
    }

    private static Bitmap scaleDown(Bitmap bitmap) {
        int w = bitmap.getWidth(), h = bitmap.getHeight();
        int max = Math.max(w, h);
        if (max <= MAX_DIMENSION) return bitmap;
        float scale = MAX_DIMENSION / (float) max;
        Bitmap scaled = Bitmap.createScaledBitmap(bitmap,
                Math.round(w * scale), Math.round(h * scale), true);
        if (scaled != bitmap) bitmap.recycle();
        return scaled;
    }

    private static int sampleSize(int width, int height) {
        int sample = 1;
        int max = Math.max(width, height);
        // Dekode dulu sampai sekitar 2048px (memori aman), lalu scaleDown ke 1280px.
        while (max / (sample * 2) >= 2048) {
            sample *= 2;
        }
        return sample;
    }

    private static int rotationFor(Context ctx, Uri uri) {
        try {
            InputStream in = ctx.getContentResolver().openInputStream(uri);
            if (in == null) return 0;
            int rotation = rotationFromStream(in);
            in.close();
            return rotation;
        } catch (Throwable t) {
            return 0;
        }
    }

    private static int rotationFor(String path) {
        try {
            return rotationFromStream(new java.io.FileInputStream(path));
        } catch (Throwable t) {
            return 0;
        }
    }

    private static int rotationFromStream(InputStream in) {
        try {
            ExifInterface exif = new ExifInterface(in);
            switch (exif.getAttributeInt(ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL)) {
                case ExifInterface.ORIENTATION_ROTATE_90:
                    return 90;
                case ExifInterface.ORIENTATION_ROTATE_180:
                    return 180;
                case ExifInterface.ORIENTATION_ROTATE_270:
                    return 270;
                default:
                    return 0;
            }
        } catch (Throwable t) {
            return 0;
        }
    }
}
