package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/** Helper bersama untuk layar-layar native. */
public class Common {
    public interface PagerCb {
        void go(int page);
    }

    public interface PickCb {
        void pick(int index);
    }

    public static JSONArray arr(JSONObject o, String key) {
        if (o == null) return new JSONArray();
        JSONArray a = o.optJSONArray(key);
        return a == null ? new JSONArray() : a;
    }

    public static JSONObject obj(JSONArray a, int i) {
        if (a == null || i < 0 || i >= a.length()) return null;
        return a.optJSONObject(i);
    }

    public static String today() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d",
                c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    public static String monthStart() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-01",
                c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1);
    }

    public static String pct(double v) {
        if (Double.isNaN(v)) return "-";
        return String.format(Locale.US, "%.1f%%", v);
    }

    public static String score(double v) {
        return Ui.num(v);
    }

    public static TextView bigValue(Activity a, String value) {
        // Gaya a-num portal Rekapin: angka monospace tebal tabular.
        TextView t = Ui.text(a, value, 21, Ui.TEXT, true);
        t.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        t.setIncludeFontPadding(false);
        return t;
    }

    /** Sel statistik tanpa kartu; dipakai di dalam kartu grid. */
    private static LinearLayout statCell(Activity a, String label, String value, String hint, int iconRes) {
        LinearLayout col = Ui.column(a, 0);
        if (iconRes != 0) {
            LinearLayout top = Ui.row(a);
            top.setGravity(Gravity.TOP);
            LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(Ui.dp(a, 18), Ui.dp(a, 18));
            ilp.rightMargin = Ui.dp(a, 6);
            ilp.topMargin = Ui.dp(a, 1);
            top.addView(Ui.icon(a, iconRes, 18, iconTileTint(iconRes)), ilp);
            TextView labelView = Ui.text(a, label, 11, Ui.TEXT, true);
            labelView.setMaxLines(2);
            labelView.setEllipsize(android.text.TextUtils.TruncateAt.END);
            top.addView(labelView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            col.addView(top);
        } else {
            TextView labelView = Ui.text(a, label, 11, Ui.TEXT, true);
            labelView.setMaxLines(2);
            labelView.setEllipsize(android.text.TextUtils.TruncateAt.END);
            col.addView(labelView);
        }
        LinearLayout.LayoutParams vp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        vp.topMargin = Ui.dp(a, 2);
        col.addView(bigValue(a, value), vp);
        if (hint != null && hint.length() > 0) {
            LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            hp.topMargin = Ui.dp(a, 1);
            TextView hintView = Ui.text(a, hint, 10.5f, Ui.MUTED, false);
            hintView.setMaxLines(2);
            hintView.setEllipsize(android.text.TextUtils.TruncateAt.END);
            col.addView(hintView, hp);
        }
        return col;
    }

    /** Grid statistik dalam satu kartu; pemisah tipis antar sel. */
    public static void addStats(Activity a, LinearLayout parent, String[] labels, String[] values, String[] hints) {
        addStats(a, parent, labels, values, hints, null);
    }

    public static void addStats(Activity a, LinearLayout parent, String[] labels, String[] values, String[] hints, int[] icons) {
        LinearLayout card = Ui.card(a);
        card.setPadding(Ui.dp(a, 10), Ui.dp(a, 10), Ui.dp(a, 10), Ui.dp(a, 10));
        for (int i = 0; i < labels.length; i += 2) {
            LinearLayout row = Ui.row(a);
            row.setGravity(Gravity.TOP);
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            row.addView(statCell(a, labels[i], values[i], hints[i], icons != null && i < icons.length ? icons[i] : 0),
                    new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            if (i + 1 < labels.length) {
                LinearLayout.LayoutParams vlp = new LinearLayout.LayoutParams(Ui.dp(a, 1), ViewGroup.LayoutParams.MATCH_PARENT);
                vlp.leftMargin = Ui.dp(a, 8);
                vlp.rightMargin = Ui.dp(a, 8);
                row.addView(Ui.vDivider(a), vlp);
                int iconR = icons != null && i + 1 < icons.length ? icons[i + 1] : 0;
                row.addView(statCell(a, labels[i + 1], values[i + 1], hints[i + 1], iconR),
                        new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            card.addView(row, rp);
            if (i + 2 < labels.length) {
                LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(a, 1));
                dlp.topMargin = Ui.dp(a, 8);
                dlp.bottomMargin = Ui.dp(a, 8);
                card.addView(Ui.divider(a), dlp);
            }
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(a, 8);
        parent.addView(card, lp);
    }

    /** Label seksi kecil uppercase navy — gaya a-lbl portal Rekapin. */
    public static TextView sectionLabel(Activity a, String title) {
        TextView t = Ui.text(a, title.toUpperCase(java.util.Locale.ROOT), 10, Ui.PETROL, true);
        t.setLetterSpacing(0.16f);
        return t;
    }

    /** Header seksi: label uppercase + subjudul netral (gaya portal Rekapin). */
    public static void addSectionHeader(Activity a, LinearLayout parent, String title, String subtitle) {
        TextView t = sectionLabel(a, title);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(a, 14);
        parent.addView(t, lp);
        if (subtitle != null && subtitle.length() > 0) {
            LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            sp.topMargin = Ui.dp(a, 2);
            sp.bottomMargin = Ui.dp(a, 4);
            parent.addView(Ui.muted(a, subtitle), sp);
        }
    }

    /** Warna latar tile ikon modul; lima keluarga aksen, bukan warna acak per data. */
    public static int iconTileBg(int iconRes) {
        if (iconRes == R.drawable.ic_schedule || iconRes == R.drawable.ic_weights) return Ui.TILE_AMBER;
        if (iconRes == R.drawable.ic_attendance || iconRes == R.drawable.ic_classes) return Ui.TILE_GREEN;
        if (iconRes == R.drawable.ic_assessment || iconRes == R.drawable.ic_reports) return Ui.TILE_BLUE;
        if (iconRes == R.drawable.ic_students || iconRes == R.drawable.ic_teachers) return Ui.TILE_TERRACOTTA;
        if (iconRes == R.drawable.ic_error) return Ui.DANGER_BG;
        if (iconRes == R.drawable.ic_logout) return Ui.MUTED_BG;
        return Ui.TILE_PETROL;
    }

    public static int iconTileTint(int iconRes) {
        if (iconRes == R.drawable.ic_schedule || iconRes == R.drawable.ic_weights) return Ui.WARNING;
        if (iconRes == R.drawable.ic_attendance || iconRes == R.drawable.ic_classes) return Ui.SUCCESS;
        if (iconRes == R.drawable.ic_assessment || iconRes == R.drawable.ic_reports) return Ui.INFO;
        if (iconRes == R.drawable.ic_students || iconRes == R.drawable.ic_teachers) return Ui.TERRACOTTA;
        if (iconRes == R.drawable.ic_error) return Ui.DANGER;
        if (iconRes == R.drawable.ic_logout) return Ui.MUTED;
        return Ui.PETROL;
    }

    /** Kartu menu berikon untuk dashboard. */
    public static LinearLayout menuCard(Activity a, String label, String desc, int iconRes, View.OnClickListener onClick) {
        LinearLayout card = Ui.card(a);
        card.setClickable(true);
        card.setFocusable(true);
        card.setOnClickListener(onClick);
        Ui.ripple(card);
        card.setMinimumHeight(Ui.dp(a, 76));
        card.setPadding(Ui.dp(a, 9), Ui.dp(a, 9), Ui.dp(a, 9), Ui.dp(a, 9));
        LinearLayout top = Ui.row(a);
        top.setGravity(Gravity.TOP);
        LinearLayout box = Ui.iconBox(a, iconRes, 30, 16, iconTileBg(iconRes), iconTileTint(iconRes));
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(Ui.dp(a, 30), Ui.dp(a, 30));
        blp.rightMargin = Ui.dp(a, 8);
        top.addView(box, blp);
        LinearLayout col = Ui.column(a, 0);
        col.addView(Ui.text(a, label, 12.5f, Ui.TEXT, true));
        TextView d = Ui.text(a, desc, 10, Ui.MUTED, false);
        d.setLineSpacing(0, 1.12f);
        d.setMaxLines(2);
        d.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams dp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        dp.topMargin = Ui.dp(a, 1);
        col.addView(d, dp);
        top.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        card.addView(top);
        return card;
    }

    /** Item menu grid: lingkaran ikon di atas, label di bawah. */
    public static LinearLayout menuGridItem(Activity a, String label, int iconRes, View.OnClickListener onClick) {
        LinearLayout item = new LinearLayout(a);
        item.setOrientation(LinearLayout.VERTICAL);
        item.setGravity(Gravity.CENTER_HORIZONTAL);
        item.setBackground(Ui.pressable(a, 0x00000000, 0, 10));
        item.setMinimumHeight(Ui.dp(a, 78));
        item.setPadding(Ui.dp(a, 2), Ui.dp(a, 6), Ui.dp(a, 2), Ui.dp(a, 6));
        item.setClickable(true);
        item.setFocusable(true);
        item.setContentDescription(label);
        item.setOnClickListener(onClick);

        LinearLayout circle = new LinearLayout(a);
        circle.setGravity(Gravity.CENTER);
        circle.setBackground(Ui.round(a, Ui.TILE_BLUE, 0, 26));
        circle.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        circle.addView(Ui.icon(a, iconRes, 24, iconTileTint(iconRes)));
        item.addView(circle, new LinearLayout.LayoutParams(Ui.dp(a, 52), Ui.dp(a, 52)));

        TextView text = Ui.text(a, label, 11, Ui.TEXT, true);
        text.setGravity(Gravity.CENTER);
        text.setSingleLine(true);
        text.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(a, 6);
        item.addView(text, lp);
        return item;
    }

    /** Baris daftar konsisten: lingkaran ikon, judul, subjudul, chevron. */
    public static LinearLayout listCard(Activity a, int iconRes, String title, String subtitle,
                                        View trailing, View.OnClickListener onClick) {
        LinearLayout card = Ui.card(a);
        card.setPadding(Ui.dp(a, 12), Ui.dp(a, 10), Ui.dp(a, 12), Ui.dp(a, 10));
        LinearLayout main = Ui.row(a);
        main.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout iconBox = Ui.iconCircle(a, iconRes, 34, 18, iconTileBg(iconRes), iconTileTint(iconRes));
        LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(Ui.dp(a, 34), Ui.dp(a, 34));
        ilp.rightMargin = Ui.dp(a, 10);
        main.addView(iconBox, ilp);

        LinearLayout col = Ui.column(a, 0);
        TextView titleView = Ui.text(a, title, 14, Ui.TEXT, true);
        titleView.setSingleLine(true);
        titleView.setEllipsize(android.text.TextUtils.TruncateAt.END);
        col.addView(titleView);
        if (subtitle != null && subtitle.length() > 0) {
            TextView sub = Ui.text(a, subtitle, 12, Ui.MUTED, false);
            sub.setMaxLines(2);
            sub.setEllipsize(android.text.TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            slp.topMargin = Ui.dp(a, 1);
            col.addView(sub, slp);
        }
        main.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        if (trailing != null) {
            LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tlp.leftMargin = Ui.dp(a, 8);
            main.addView(trailing, tlp);
        }
        if (onClick != null) {
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(Ui.dp(a, 18), Ui.dp(a, 18));
            clp.leftMargin = Ui.dp(a, 6);
            main.addView(Ui.icon(a, R.drawable.ic_chevron_right, 18, Ui.HINT), clp);
            card.setOnClickListener(onClick);
            card.setClickable(true);
            card.setFocusable(true);
            card.setBackground(Ui.pressable(a, Ui.CARD, Ui.BORDER_SOFT, 12));
            card.setElevation(Ui.dp(a, 1));
        }
        card.addView(main);
        return card;
    }

    public static int moduleIcon(String label) {
        if ("Jadwal".equals(label)) return R.drawable.ic_schedule;
        if ("Kehadiran".equals(label)) return R.drawable.ic_attendance;
        if ("Jurnal".equals(label) || "Jurnal Harian".equals(label)) return R.drawable.ic_journal;
        if ("Penilaian".equals(label)) return R.drawable.ic_assessment;
        if ("Siswa".equals(label)) return R.drawable.ic_students;
        if ("Kelas".equals(label)) return R.drawable.ic_classes;
        if ("Mapel".equals(label)) return R.drawable.ic_subjects;
        if ("Bobot Nilai".equals(label)) return R.drawable.ic_weights;
        if ("Guru".equals(label)) return R.drawable.ic_teachers;
        if ("Laporan".equals(label)) return R.drawable.ic_reports;
        if ("Beranda".equals(label)) return R.drawable.ic_dashboard;
        if ("Semua Fitur".equals(label)) return R.drawable.ic_dashboard;
        if ("Keluar".equals(label)) return R.drawable.ic_logout;
        return R.drawable.ic_dashboard;
    }

    public static String moduleDesc(String label) {
        if ("Jadwal".equals(label)) return "Agenda mengajar per hari";
        if ("Kehadiran".equals(label)) return "Isi presensi kelas";
        if ("Jurnal Harian".equals(label)) return "Catat materi dan nilai";
        if ("Penilaian".equals(label)) return "Daftar dan rekap nilai";
        if ("Siswa".equals(label)) return "Data siswa dan kelas";
        if ("Kelas".equals(label)) return "Rombongan belajar";
        if ("Mapel".equals(label)) return "Mata pelajaran";
        if ("Bobot Nilai".equals(label)) return "Persentase penilaian";
        if ("Guru".equals(label)) return "Akun guru aktif";
        if ("Laporan".equals(label)) return "Rekap kehadiran dan nilai";
        if ("Beranda".equals(label)) return "Ringkasan hari ini";
        if ("Keluar".equals(label)) return "Akhiri sesi aplikasi";
        return "";
    }

    /** Tile menu ringkas berikon untuk dialog menu top bar. */
    public static LinearLayout menuTile(Activity a, String label, int iconRes, View.OnClickListener onClick) {
        LinearLayout tile = new LinearLayout(a);
        tile.setOrientation(LinearLayout.HORIZONTAL);
        tile.setGravity(Gravity.CENTER_VERTICAL);
        tile.setBackground(Ui.round(a, Ui.CARD, Ui.BORDER_SOFT, 10));
        Ui.ripple(tile);
        tile.setMinimumHeight(Ui.dp(a, 44));
        int p = Ui.dp(a, 8);
        tile.setPadding(p, p, p, p);
        tile.setClickable(true);
        tile.setFocusable(true);
        tile.setOnClickListener(onClick);
        LinearLayout box = Ui.iconBox(a, iconRes, 28, 15, iconTileBg(iconRes), iconTileTint(iconRes));
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(Ui.dp(a, 28), Ui.dp(a, 28));
        blp.rightMargin = Ui.dp(a, 8);
        tile.addView(box, blp);
        tile.addView(Ui.text(a, label, 12.5f, Ui.TEXT, true),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        return tile;
    }

    public static void addPager(Activity a, LinearLayout parent, final int page, final int totalPages, final PagerCb cb) {
        if (totalPages <= 1) return;
        LinearLayout row = Ui.row(a);
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.topMargin = Ui.dp(a, 8);
        Button prev = Ui.smallButton(a, "Sebelumnya", new View.OnClickListener() {
            @Override public void onClick(View v) { if (page > 1) cb.go(page - 1); }
        });
        prev.setEnabled(page > 1);
        prev.setAlpha(page > 1 ? 1f : 0.45f);
        row.addView(prev);
        TextView info = Ui.text(a, "Hal. " + page + " / " + totalPages, 13, Ui.MUTED, false);
        LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        ilp.leftMargin = Ui.dp(a, 6);
        ilp.rightMargin = Ui.dp(a, 6);
        row.addView(info, ilp);
        Button next = Ui.smallButton(a, "Berikutnya", new View.OnClickListener() {
            @Override public void onClick(View v) { if (page < totalPages) cb.go(page + 1); }
        });
        next.setEnabled(page < totalPages);
        next.setAlpha(page < totalPages ? 1f : 0.45f);
        row.addView(next);
        parent.addView(row, rp);
    }

    public static void setupSpinner(Spinner sp, List<String> labels, List<String> ids, String selectedId) {
        Ui.setItems(sp, labels, ids == null ? 0 : Math.max(0, ids.indexOf(selectedId)));
    }

    /** Spinner yang langsung memicu aksi saat pilihan berubah. */
    public static void autoApplySpinner(Spinner sp, final List<String> ids, final Runnable onChange) {
        sp.setTag(selectedId(sp, ids));
        sp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                String next = position >= 0 && position < ids.size() && ids.get(position) != null
                        ? ids.get(position) : "";
                if (next.equals(String.valueOf(sp.getTag()))) return;
                sp.setTag(next);
                onChange.run();
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {
            }
        });
    }

    /** Field teks yang memicu aksi setelah user berhenti mengetik. */
    public static void autoApplyText(final EditText field, final Runnable onChange) {
        field.addTextChangedListener(new android.text.TextWatcher() {
            private final Runnable run = new Runnable() {
                @Override
                public void run() {
                    onChange.run();
                }
            };

            @Override
            public void afterTextChanged(android.text.Editable s) {
                field.removeCallbacks(run);
                field.postDelayed(run, 350);
            }

            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }
        });
    }

    public static String selectedId(Spinner sp, List<String> ids) {
        int p = sp.getSelectedItemPosition();
        if (p < 0 || p >= ids.size()) return "";
        return ids.get(p) == null ? "" : ids.get(p);
    }

    public static List<String> labels(JSONArray items, String key) {
        List<String> list = new ArrayList<String>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            list.add(o == null ? "" : o.optString(key, ""));
        }
        return list;
    }

    public static List<String> ids(JSONArray items) {
        List<String> list = new ArrayList<String>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            list.add(o == null ? "" : o.optString("id", ""));
        }
        return list;
    }

    public static void pick(Activity a, String title, final List<String> labels, int selected, final PickCb cb) {
        final String[] arr = labels.toArray(new String[0]);
        new AlertDialog.Builder(a)
                .setTitle(title)
                .setSingleChoiceItems(arr, selected, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        dialog.dismiss();
                        cb.pick(which);
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    public static EditText wrapField(Activity a, LinearLayout parent, String label, EditText field) {
        LinearLayout group = Ui.fieldGroup(a, label, field);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 8);
        parent.addView(group, lp);
        return field;
    }

    public static Spinner wrapSpinner(Activity a, LinearLayout parent, String label, Spinner spinner) {
        LinearLayout group = Ui.fieldGroup(a, label, spinner);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 8);
        parent.addView(group, lp);
        return spinner;
    }

    public static View dateWrap(Activity a, LinearLayout parent, String label, Ui.DateView field) {
        LinearLayout group = Ui.fieldGroup(a, label, field);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 8);
        parent.addView(group, lp);
        return group;
    }

    public static View timeWrap(Activity a, LinearLayout parent, String label, Ui.TimeView field) {
        LinearLayout group = Ui.fieldGroup(a, label, field);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 8);
        parent.addView(group, lp);
        return group;
    }

    public static TextView chip(Activity a, String text) {
        return Ui.badge(a, text, Ui.TABLE_HEADER, Ui.PETROL);
    }

    public static TextView chipMuted(Activity a, String text) {
        return Ui.badge(a, text, Ui.MUTED_BG, Ui.MUTED);
    }
}
