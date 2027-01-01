package id.my.bethari.jurnal;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileNotFoundException;

/**
 * ContentProvider sederhana untuk menyajikan berkas APK pembaruan
 * (cache/update.apk) sebagai content:// URI agar bisa dipasang
 * tanpa FileProvider AndroidX.
 */
public class UpdateProvider extends ContentProvider {
    public static final String AUTHORITY = "id.my.bethari.jurnal.update";
    public static final Uri CONTENT_URI = Uri.parse("content://" + AUTHORITY + "/update.apk");

    private File file;

    @Override
    public boolean onCreate() {
        file = new File(getContext().getCacheDir(), "update.apk");
        return true;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection,
                       String[] selectionArgs, String sortOrder) {
        MatrixCursor cursor = new MatrixCursor(new String[]{"_display_name", "_size"});
        if (file.exists()) cursor.addRow(new Object[]{"update.apk", file.length()});
        return cursor;
    }

    @Override
    public String getType(Uri uri) {
        return "application/vnd.android.package-archive";
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (file == null || !file.exists()) {
            throw new FileNotFoundException("Berkas pembaruan belum tersedia.");
        }
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) { return null; }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) { return 0; }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }
}
