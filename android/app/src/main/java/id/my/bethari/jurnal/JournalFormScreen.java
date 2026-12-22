package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.provider.MediaStore;
import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

public class JournalFormScreen extends Screen {
    private final String scheduleId;
    private final String date;
    private LinearLayout content;
    private ScrollView scroll;
    private EditText materiField;
    private Switch assessmentSwitch;
    private Spinner weightSpinner;
    private Spinner nameSpinner;
    private JSONArray nameOptions = new JSONArray();
    private String lastWeightId = "";
    private final List<String> weightIds = new ArrayList<String>();
    private final List<String> nameIds = new ArrayList<String>();
    private final List<String> studentIds = new ArrayList<String>();
    private final List<EditText> scoreFields = new ArrayList<EditText>();
    private LinearLayout weightGroup;
    private LinearLayout scoresGroup;
    private TextView nameHint;
    private LinearLayout photosGroup;
    private JSONArray existingPhotos = new JSONArray();
    private final List<byte[]> pendingPhotos = new ArrayList<byte[]>();
    private String savedJournalId;
    private File cameraFile;

    private static final int REQ_CAMERA = 4101;
    private static final int REQ_GALLERY = 4102;

    private static class PendingPhoto {
        final byte[] bytes;
        PendingPhoto(byte[] bytes) { this.bytes = bytes; }
    }

    public JournalFormScreen(MainActivity host, String scheduleId, String date) {
        super(host);
        this.scheduleId = scheduleId;
        this.date = date;
    }

    @Override
    public String title() {
        return "Jurnal Harian";
    }

    @Override
    public View createView() {
        LinearLayout page = Ui.column(host, 12);
        page.setBackgroundColor(Ui.PAGE_BG);
        content = Ui.column(host, 0);
        page.addView(content);
        scroll = Ui.scroll(host, page);
        load();
        return scroll;
    }

    private void load() {
        host.showLoading("Memuat jurnal...");
        api.get("/journals/session?scheduleId=" + scheduleId + "&date=" + date, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                render(body);
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                content.removeAllViews();
                content.addView(errorView(message, new Runnable() {
                    @Override
                    public void run() {
                        load();
                    }
                }));
            }
        });
    }

    private void render(JSONObject body) {
        content.removeAllViews();
        studentIds.clear();
        scoreFields.clear();
        weightIds.clear();
        nameIds.clear();
        nameOptions = Common.arr(body, "assessmentNames");
        JSONObject schedule = body.optJSONObject("schedule");
        if (schedule == null) schedule = new JSONObject();
        final JSONObject journal = body.optJSONObject("journal");
        boolean isEdit = journal != null;
        existingPhotos = Common.arr(body, "photos");
        savedJournalId = isEdit ? Ui.str(journal, "id") : null;

        LinearLayout meta = Ui.card(host);
        LinearLayout head = Ui.row(host);
        head.setGravity(android.view.Gravity.CENTER_VERTICAL);
        head.addView(Ui.text(host, Ui.str(schedule, "mapel"), 16, Ui.TEXT, true));
        TextView chip = Common.chip(host, Ui.str(schedule, "classroom"));
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cp.leftMargin = dp(8);
        head.addView(chip, cp);
        meta.addView(head);
        LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mlp.topMargin = dp(4);
        meta.addView(Ui.text(host, Ui.longDate(date) + " · " + Ui.str(schedule, "hari")
                + " · Jam ke-" + Ui.intVal(schedule, "jamKe", 0) + " · "
                + Ui.str(schedule, "jamMulai") + "–" + Ui.str(schedule, "jamSelesai"), 12.5f, Ui.MUTED, false), mlp);
        if (Ui.str(schedule, "teacherName").length() > 0) {
            LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tp.topMargin = dp(2);
            meta.addView(Ui.text(host, "Guru: " + Ui.str(schedule, "teacherName"), 12.5f, Ui.MUTED, false), tp);
        }
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mp.topMargin = dp(10);
        meta.addView(isEdit ? Ui.badge(host, "Edit jurnal", Ui.TABLE_HEADER, Ui.PETROL)
                : Ui.badge(host, "Jurnal baru", Ui.MUTED_BG, Ui.MUTED), mp);
        content.addView(meta);

        LinearLayout form = Ui.card(host);
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        fp.topMargin = dp(8);
        materiField = Ui.input(host, "Materi / kegiatan pembelajaran", InputType.TYPE_CLASS_TEXT
                | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        if (journal != null) materiField.setText(Ui.str(journal, "materi"));
        Common.wrapField(host, form, "Materi", materiField);

        final String aiMapel = Ui.str(schedule, "mapel");
        final String aiClassroom = Ui.str(schedule, "classroom");
        LinearLayout aiRow = Ui.row(host);
        aiRow.setGravity(android.view.Gravity.END);
        aiRow.addView(Ui.smallButton(host, "Tulis dengan AI", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openAiDialog(aiMapel, aiClassroom);
            }
        }));
        LinearLayout.LayoutParams aiLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        aiLp.bottomMargin = dp(6);
        form.addView(aiRow, aiLp);

        LinearLayout switchRow = Ui.row(host);
        switchRow.setGravity(android.view.Gravity.CENTER_VERTICAL);
        assessmentSwitch = new Switch(host);
        assessmentSwitch.setText("Ada penilaian pada pertemuan ini");
        assessmentSwitch.setTextSize(14);
        assessmentSwitch.setTextColor(Ui.TEXT);
        assessmentSwitch.setTypeface(Ui.fontMedium(host));
        assessmentSwitch.setChecked(journal != null && journal.optBoolean("hasAssessment", false));
        switchRow.addView(assessmentSwitch);
        form.addView(switchRow);

        final JSONArray weights = Common.arr(body, "gradeWeights");
        weightGroup = Ui.column(host, 0);
        weightSpinner = Ui.spinner(host);
        nameSpinner = Ui.spinner(host);
        List<String> labels = new ArrayList<String>();
        for (int i = 0; i < weights.length(); i++) {
            JSONObject w = Common.obj(weights, i);
            if (w == null) continue;
            weightIds.add(Ui.str(w, "id"));
            labels.add(Ui.str(w, "name") + " (" + Ui.numField(w, "weight") + "%)");
        }
        if (labels.isEmpty()) {
            labels.add("Belum ada bobot nilai");
            weightIds.add("");
        }
        String initialWeightId = journal != null ? Ui.str(journal, "gradeWeightId") : "";
        String initialNameId = journal != null ? Ui.str(journal, "assessmentNameId") : "";
        Common.setupSpinner(weightSpinner, labels, weightIds, initialWeightId);
        Common.wrapSpinner(host, weightGroup, "Bobot Nilai", weightSpinner);
        if (weights.length() == 0) {
            weightGroup.addView(Ui.text(host, "Belum ada bobot nilai untuk mapel ini. Tambahkan dulu di menu Bobot Nilai.",
                    12, Ui.DANGER, false));
        }
        Common.wrapSpinner(host, weightGroup, "Nama Penilaian", nameSpinner);
        nameHint = Ui.text(host, "Belum ada nama penilaian untuk bobot ini. Tambahkan dulu di menu Penilaian, tab Nama Penilaian.",
                12, Ui.DANGER, false);
        nameHint.setLineSpacing(0, 1.16f);
        weightGroup.addView(nameHint);
        refreshNames(initialNameId);
        lastWeightId = weightIds.isEmpty() ? "" : Common.selectedId(weightSpinner, weightIds);
        weightSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                String current = weightIds.isEmpty() ? "" : Common.selectedId(weightSpinner, weightIds);
                if (current.equals(lastWeightId)) return;
                lastWeightId = current;
                refreshNames("");
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {
            }
        });
        form.addView(weightGroup);
        content.addView(form, fp);

        renderPhotoSection();
        Common.addSectionHeader(host, content, "Nilai Siswa", "Isi 0–100 untuk siswa yang dinilai. Kosongkan yang tidak dinilai.");
        scoresGroup = Ui.column(host, 0);
        JSONArray students = Common.arr(body, "students");
        if (students.length() == 0) {
            scoresGroup.addView(emptyView("Belum ada siswa di kelas ini."));
        } else {
            for (int i = 0; i < students.length(); i++) {
                JSONObject s = Common.obj(students, i);
                if (s == null) continue;
                LinearLayout row = Ui.card(host);
                row.setPadding(dp(12), dp(8), dp(12), dp(8));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(8);
                LinearLayout line = Ui.row(host);
                line.setGravity(android.view.Gravity.CENTER_VERTICAL);
                LinearLayout textCol = Ui.column(host, 0);
                textCol.addView(Ui.text(host, Ui.str(s, "name"), 14, Ui.TEXT, true));
                LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                nlp.topMargin = dp(2);
                textCol.addView(Ui.text(host, "NIS " + Ui.str(s, "nis"), 11, Ui.MUTED, false), nlp);
                line.addView(textCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                EditText score = Ui.numberInput(host, "0–100");
                score.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
                score.setMinimumWidth(dp(84));
                if (s.has("score") && !s.isNull("score")) {
                    score.setText(Ui.num(Ui.doubleVal(s, "score", Double.NaN)));
                }
                LinearLayout.LayoutParams scp = new LinearLayout.LayoutParams(dp(92), ViewGroup.LayoutParams.WRAP_CONTENT);
                scp.leftMargin = dp(10);
                line.addView(score, scp);
                row.addView(line);
                scoresGroup.addView(row, lp);
                studentIds.add(Ui.str(s, "id"));
                scoreFields.add(score);
            }
        }
        content.addView(scoresGroup);

        final boolean startOn = assessmentSwitch.isChecked();
        weightGroup.setVisibility(startOn ? View.VISIBLE : View.GONE);
        scoresGroup.setVisibility(startOn ? View.VISIBLE : View.GONE);
        assessmentSwitch.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                weightGroup.setVisibility(isChecked ? View.VISIBLE : View.GONE);
                scoresGroup.setVisibility(isChecked ? View.VISIBLE : View.GONE);
            }
        });

        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bp.topMargin = dp(10);
        content.addView(Ui.button(host, "Simpan Jurnal", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                save();
            }
        }), bp);
    }

    private void refreshNames(String preferredId) {
        nameIds.clear();
        List<String> labels = new ArrayList<String>();
        String weightId = weightIds.isEmpty() ? "" : Common.selectedId(weightSpinner, weightIds);
        if (weightId.length() > 0) {
            for (int i = 0; i < nameOptions.length(); i++) {
                JSONObject n = nameOptions.optJSONObject(i);
                if (n == null) continue;
                if (!weightId.equals(Ui.str(n, "gradeWeightId"))) continue;
                nameIds.add(Ui.str(n, "id"));
                labels.add(Ui.str(n, "name"));
            }
        }
        if (labels.isEmpty()) {
            labels.add(weightId.length() == 0 ? "Pilih bobot nilai dulu" : "Belum ada nama penilaian");
            nameIds.add("");
        }
        Ui.setItems(nameSpinner, labels, Math.max(0, nameIds.indexOf(preferredId)));
        nameSpinner.setEnabled(nameIds.size() > 0 && nameIds.get(0).length() > 0);
        nameHint.setVisibility(nameSpinner.isEnabled() ? View.GONE : View.VISIBLE);
    }

    private void openAiDialog(final String mapel, final String classroom) {
        final EditText topikField = Ui.textInput(host, "Topik / inti kegiatan");
        LinearLayout box = Ui.column(host, 0);
        box.addView(topikField);
        TextView note = Ui.muted(host, "AI menyusun draf dari mapel dan kelas sesi ini. Draf bisa disunting sebelum disimpan.");
        note.setTextSize(11.5f);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(8);
        box.addView(note, nlp);
        ScrollView sv = new ScrollView(host);
        int pad = dp(14);
        sv.setPadding(pad, dp(2), pad, 0);
        sv.addView(box);

        final AlertDialog[] holder = new AlertDialog[1];
        final boolean[] busy = {false};
        AlertDialog dialog = new AlertDialog.Builder(host)
                .setTitle("Tulis Materi dengan AI")
                .setView(sv)
                .setNegativeButton("Batal", null)
                .setPositiveButton("Susun", null)
                .create();
        holder[0] = dialog;
        dialog.show();
        Button positive = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        if (positive != null) positive.setAllCaps(false);
        positive.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String topik = topikField.getText().toString().trim();
                if (topik.length() < 3) {
                    topikField.setError("Tulis dulu topik atau inti kegiatannya.");
                    return;
                }
                if (busy[0]) return;
                busy[0] = true;
                host.showLoading("Menyusun materi...");
                JSONObject body = new JSONObject();
                try {
                    body.put("mapel", mapel);
                    body.put("kelas", classroom);
                    body.put("topik", topik);
                } catch (Exception ignored) {
                }
                api.post("/journals/ai-draft", body, new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        busy[0] = false;
                        String materi = Ui.str(res, "materi");
                        if (materi.length() == 0) {
                            host.toast("AI tidak menghasilkan materi. Coba topik lain.");
                            return;
                        }
                        materiField.setText(materi);
                        materiField.setSelection(materi.length());
                        if (holder[0] != null && holder[0].isShowing()) holder[0].dismiss();
                        host.toast("Materi tersusun. Bisa disunting sebelum disimpan.");
                    }

                    @Override
                    public void fail(String message) {
                        host.hideLoading();
                        busy[0] = false;
                        host.toast(message);
                    }
                });
            }
        });
    }

    // ---------------- Foto kegiatan ----------------

    private int photoCount() {
        return existingPhotos.length() + pendingPhotos.size();
    }

    private void renderPhotoSection() {
        LinearLayout card = Ui.card(host);
        LinearLayout head = Ui.row(host);
        head.setGravity(android.view.Gravity.CENTER_VERTICAL);
        head.addView(Ui.text(host, "Foto Kegiatan", 14, Ui.TEXT, true),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        boolean full = photoCount() >= 6;
        head.addView(Ui.smallButton(host, "Kamera", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pickCamera();
            }
        }));
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        glp.leftMargin = dp(6);
        head.addView(Ui.smallButton(host, "Galeri", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pickGallery();
            }
        }), glp);
        card.addView(head);

        photosGroup = Ui.column(host, 0);
        LinearLayout.LayoutParams pgp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pgp.topMargin = dp(8);
        card.addView(photosGroup, pgp);
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        fp.topMargin = dp(8);
        content.addView(card, fp);
        renderPhotos(full);
    }

    private void renderPhotos(boolean full) {
        photosGroup.removeAllViews();
        if (photoCount() == 0) {
            photosGroup.addView(Ui.muted(host,
                    "Belum ada foto. Ketuk Kamera untuk mengambil foto langsung, atau Galeri untuk memilih dari HP."));
            return;
        }
        photosGroup.addView(Ui.muted(host, photoCount() + "/6 foto"
                + (full ? " (maksimal tercapai)" : "")));
        for (int i = 0; i < existingPhotos.length(); i++) {
            JSONObject p = existingPhotos.optJSONObject(i);
            if (p == null) continue;
            photosGroup.addView(photoRow(p.optString("caption", ""), true, i));
        }
        for (int i = 0; i < pendingPhotos.size(); i++) {
            photosGroup.addView(pendingRow(i));
        }
    }

    private LinearLayout photoRow(final String caption, final boolean uploaded, final int index) {
        LinearLayout row = Ui.row(host);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        final ImageView thumb = new ImageView(host);
        thumb.setBackgroundColor(Ui.MUTED_BG);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(dp(56), dp(56));
        row.addView(thumb, tp);
        LinearLayout col = Ui.column(host, 0);
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        clp.leftMargin = dp(10);
        row.addView(col, clp);
        col.addView(Ui.text(host, uploaded ? "Foto tersimpan" : "Belum terunggah", 13, Ui.TEXT, true));
        if (caption.length() > 0) {
            col.addView(Ui.muted(host, caption));
        }
        LinearLayout deleteHolder = Ui.row(host);
        row.addView(deleteHolder);
        if (uploaded) {
            deleteHolder.addView(Ui.dangerButton(host, "Hapus", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    deleteExisting(index);
                }
            }));
            JSONObject p = existingPhotos.optJSONObject(index);
            final String photoId = p == null ? "" : Ui.str(p, "id");
            if (photoId.length() > 0) {
                api.getBinary("/photos/" + photoId + "/raw", new Api.BinaryCb() {
                    @Override
                    public void ok(byte[] bytes) {
                        Bitmap bmp = PhotoUtils.thumbnail(bytes);
                        if (bmp != null && thumb.isAttachedToWindow()) {
                            thumb.setImageBitmap(bmp);
                        }
                    }

                    @Override
                    public void fail(String message) {
                        // Thumbnail tetap polos; tidak mengganggu alur utama.
                    }
                });
            }
        } else {
            final int pendingIndex = index;
            deleteHolder.addView(Ui.smallButton(host, "Batal", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    if (pendingIndex < pendingPhotos.size()) {
                        pendingPhotos.remove(pendingIndex);
                        renderPhotos(false);
                    }
                }
            }));
            byte[] bytes = pendingIndex < pendingPhotos.size() ? pendingPhotos.get(pendingIndex) : null;
            if (bytes != null) {
                Bitmap bmp = PhotoUtils.thumbnail(bytes);
                if (bmp != null) thumb.setImageBitmap(bmp);
            }
        }
        return row;
    }

    private LinearLayout pendingRow(final int index) {
        return photoRow("", false, index);
    }

    private void pickCamera() {
        if (photoCount() >= 6) {
            host.toast("Maksimal 6 foto per jurnal.");
            return;
        }
        File dir = new File(host.getExternalFilesDir(null), "kamera");
        if (!dir.exists()) dir.mkdirs();
        cameraFile = new File(dir, "jurnal-" + System.currentTimeMillis() + ".jpg");
        Uri uri = Uri.parse("content://" + SnapProvider.AUTHORITY + "/" + cameraFile.getName());
        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        intent.putExtra(MediaStore.EXTRA_OUTPUT, uri);
        intent.setClipData(ClipData.newRawUri("photo", uri));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            host.startActivityForResult(intent, REQ_CAMERA);
        } catch (Exception e) {
            host.toast("Aplikasi kamera tidak tersedia.");
        }
    }

    private void pickGallery() {
        if (photoCount() >= 6) {
            host.toast("Maksimal 6 foto per jurnal.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.setType("image/*");
        try {
            host.startActivityForResult(Intent.createChooser(intent, "Pilih Foto"), REQ_GALLERY);
        } catch (Exception e) {
            host.toast("Galeri tidak tersedia.");
        }
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        try {
            if (requestCode == REQ_CAMERA) {
                handleCameraResult(resultCode, data);
            } else if (requestCode == REQ_GALLERY) {
                handleGalleryResult(resultCode, data);
            }
        } catch (OutOfMemoryError e) {
            host.toast("Memori tidak cukup untuk memproses foto ini. Coba foto yang lebih kecil.");
        } catch (Throwable t) {
            host.toast(diag(t, "Gagal memproses foto"));
        }
    }

    private static String diag(Throwable t, String label) {
        StringBuilder sb = new StringBuilder(label).append(": ").append(t.toString());
        if (t.getMessage() != null) sb.append(" | ").append(t.getMessage());
        StackTraceElement[] st = t.getStackTrace();
        if (st.length > 0) {
            String cls = st[0].getClassName().replaceFirst("^.*\\.", "");
            sb.append(" @ ").append(cls).append(".").append(st[0].getMethodName())
              .append(":").append(st[0].getLineNumber());
        }
        return sb.toString();
    }

    private void handleCameraResult(int resultCode, Intent data) throws Exception {
        if (resultCode != Activity.RESULT_OK || cameraFile == null) {
            if (cameraFile != null && cameraFile.exists()) cameraFile.delete();
            return;
        }
        byte[] bytes = null;
        // 1) Beberapa aplikasi kamera menyimpan ke lokasi sendiri dan
        //    mengembalikan Uri hasilnya di data.
        if (data != null && data.getData() != null) {
            bytes = PhotoUtils.compress(host, data.getData());
        }
        // 2) Jalur utama: berkas yang kami siapkan untuk kamera, dibaca
        //    langsung dari disk (tanpa lewat provider).
        if (bytes == null) {
            bytes = PhotoUtils.compressFile(cameraFile);
        }
        // 3) Kadang kamera hanya mengembalikan thumbnail bitmap di extra.
        if (bytes == null && data != null && data.getExtras() != null
                && data.getExtras().get("data") instanceof android.graphics.Bitmap) {
            android.graphics.Bitmap bmp = (android.graphics.Bitmap) data.getExtras().get("data");
            bytes = PhotoUtils.compress(bmp);
        }
        long size = cameraFile.exists() ? cameraFile.length() : 0;
        cameraFile.delete();
        if (bytes == null) {
            host.toast(size > 0
                    ? "Foto kamera tidak bisa dibaca (" + size + " byte). Coba lagi atau pakai Galeri."
                    : "Aplikasi kamera tidak menyimpan foto. Coba lagi atau pakai Galeri.");
            return;
        }
        pendingPhotos.add(bytes);
        renderPhotos(false);
    }

    private void handleGalleryResult(int resultCode, Intent data) throws Exception {
        if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) return;
        byte[] bytes = PhotoUtils.compress(host, data.getData());
        if (bytes == null) {
            host.toast("Foto galeri tidak bisa dibaca. Coba foto lain.");
            return;
        }
        pendingPhotos.add(bytes);
        renderPhotos(false);
    }

    private void deleteExisting(final int index) {
        JSONObject p = existingPhotos.optJSONObject(index);
        if (p == null) return;
        final String photoId = Ui.str(p, "id");
        if (photoId.length() == 0) return;
        Ui.confirm(host, "Hapus Foto?",
                "Foto dihapus dari jurnal dan Google Drive, dan tidak bisa dikembalikan.",
                "Hapus", new Runnable() {
                    @Override
                    public void run() {
                        host.showLoading("Menghapus foto...");
                        api.delete("/photos/" + photoId, new Api.Cb() {
                            @Override
                            public void ok(JSONObject res) {
                                host.hideLoading();
                                JSONArray kept = new JSONArray();
                                for (int i = 0; i < existingPhotos.length(); i++) {
                                    JSONObject row = existingPhotos.optJSONObject(i);
                                    if (row == null) continue;
                                    if (photoId.equals(Ui.str(row, "id"))) continue;
                                    kept.put(row);
                                }
                                existingPhotos = kept;
                                renderPhotos(false);
                                host.toast("Foto dihapus.");
                            }

                            @Override
                            public void fail(String message) {
                                host.hideLoading();
                                host.toast(message);
                            }
                        });
                    }
                });
    }

    private void save() {
        String materi = materiField.getText().toString().trim();
        if (materi.length() < 3) {
            host.toast("Materi wajib diisi (minimal 3 karakter).");
            return;
        }
        boolean hasAssessment = assessmentSwitch.isChecked();
        String weightId = "";
        String nameId = "";
        if (hasAssessment) {
            weightId = Common.selectedId(weightSpinner, weightIds);
            if (weightId.length() == 0) {
                host.toast("Pilih bobot nilai. Bila daftar kosong, tambahkan dulu di menu Bobot Nilai.");
                return;
            }
            nameId = Common.selectedId(nameSpinner, nameIds);
            if (nameId.length() == 0) {
                host.toast("Pilih nama penilaian. Bila daftar kosong, tambahkan dulu di menu Penilaian, tab Nama Penilaian.");
                return;
            }
        }
        try {
            JSONArray scores = new JSONArray();
            for (int i = 0; i < studentIds.size(); i++) {
                String raw = scoreFields.get(i).getText().toString().trim();
                if (raw.length() == 0) continue;
                double val = Ui.parseDouble(raw);
                if (Double.isNaN(val) || val < 0 || val > 100) {
                    host.toast("Nilai harus berupa angka 0–100.");
                    scoreFields.get(i).requestFocus();
                    return;
                }
                JSONObject rec = new JSONObject();
                rec.put("studentId", studentIds.get(i));
                rec.put("score", val);
                scores.put(rec);
            }
            if (hasAssessment && scores.length() == 0) {
                host.toast("Isi minimal satu nilai, atau matikan pilihan Ada penilaian.");
                return;
            }
            JSONObject body = new JSONObject();
            body.put("scheduleId", scheduleId);
            body.put("date", date);
            body.put("materi", materi);
            body.put("hasAssessment", hasAssessment);
            if (hasAssessment) {
                body.put("gradeWeightId", weightId);
                body.put("assessmentNameId", nameId);
            }
            body.put("scores", scores);
            host.showLoading("Menyimpan jurnal...");
            api.post("/journals/session", body, new Api.Cb() {
                @Override
                public void ok(JSONObject res) {
                    String journalId = savedJournalId != null && savedJournalId.length() > 0
                            ? savedJournalId : Ui.str(res, "journalId");
                    if (pendingPhotos.isEmpty() || journalId.length() == 0) {
                        host.hideLoading();
                        host.toast("Jurnal tersimpan.");
                        host.pop();
                        return;
                    }
                    uploadPending(journalId, 0);
                }

                @Override
                public void fail(String message) {
                    host.hideLoading();
                    Ui.alert(host, "Gagal", message);
                }
            });
        } catch (Exception e) {
            host.toast("Data tidak valid.");
        }
    }

    private void uploadPending(final String journalId, final int index) {
        if (index >= pendingPhotos.size()) {
            host.hideLoading();
            host.toast("Jurnal dan " + pendingPhotos.size() + " foto tersimpan.");
            host.pop();
            return;
        }
        host.showLoading("Mengunggah foto " + (index + 1) + " dari " + pendingPhotos.size() + "...");
        api.upload("/journals/" + journalId + "/photos", pendingPhotos.get(index),
                "image/jpeg", "jurnal-" + (index + 1) + ".jpg", new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        uploadPending(journalId, index + 1);
                    }

                    @Override
                    public void fail(String message) {
                        host.hideLoading();
                        host.pop();
                        host.toast("Jurnal tersimpan, tetapi foto gagal diunggah: " + message);
                    }
                });
    }
}
