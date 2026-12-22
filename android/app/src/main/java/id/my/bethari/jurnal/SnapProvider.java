package id.my.bethari.jurnal;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/**
 * Menyajikan berkas foto sementara milik aplikasi sebagai content:// URI
 * agar aplikasi kamera bisa menulis ke sana tanpa izin penyimpanan.
 */
public class SnapProvider extends ContentProvider {

    public static final String AUTHORITY = "id.my.bethari.jurnal.snap";

    private File dir() {
        File base = getContext().getExternalFilesDir(null);
        if (base == null) base = getContext().getFilesDir();
        File dir = new File(base, "kamera");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File fileFor(Uri uri) {
        String name = new File(uri.getPath()).getName();
        return new File(dir(), name);
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection,
                        String[] selectionArgs, String sortOrder) {
        File file = fileFor(uri);
        if (projection == null) {
            projection = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        }
        MatrixCursor cursor = new MatrixCursor(projection);
        long size = file.exists() ? file.length() : 0;
        cursor.addRow(new Object[]{file.getName(), size});
        return cursor;
    }

    @Override
    public String getType(Uri uri) {
        return "image/jpeg";
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        File file = fileFor(uri);
        return file.exists() && file.delete() ? 1 : 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File file = fileFor(uri);
        boolean write = mode.contains("w");
        if (!file.exists()) {
            // Aplikasi kamera MEMBUAT berkas baru: mode tulis harus membuat file
            // yang belum ada, bukan menolaknya.
            if (!write) throw new FileNotFoundException(file.getName());
            try {
                File parent = file.getParentFile();
                if (parent != null && !parent.exists()) parent.mkdirs();
                file.createNewFile();
            } catch (java.io.IOException e) {
                throw new FileNotFoundException(file.getName());
            }
        }
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.parseMode(mode));
    }
}
