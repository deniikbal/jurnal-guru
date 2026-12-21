package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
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
        return Ui.text(a, value, 22, Ui.TEXT, true);
    }

    public static LinearLayout statCard(Activity a, String label, String value, String hint) {
        LinearLayout card = Ui.card(a);
        card.setPadding(Ui.dp(a, 12), Ui.dp(a, 10), Ui.dp(a, 12), Ui.dp(a, 10));
        card.addView(Ui.text(a, label, 11, Ui.MUTED, true));
        LinearLayout.LayoutParams vp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        vp.topMargin = Ui.dp(a, 4);
        card.addView(bigValue(a, value), vp);
        if (hint != null && hint.length() > 0) {
            LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            hp.topMargin = Ui.dp(a, 3);
            card.addView(Ui.text(a, hint, 10, Ui.MUTED, false), hp);
        }
        return card;
    }

    /** Grid kartu statistik 2 kolom; item terakhir melebar bila jumlah ganjil. */
    public static void addStats(Activity a, LinearLayout parent, String[] labels, String[] values, String[] hints) {
        for (int i = 0; i < labels.length; i += 2) {
            LinearLayout row = Ui.row(a);
            row.setGravity(Gravity.TOP);
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rp.topMargin = Ui.dp(a, 8);
            parent.addView(row, rp);
            LinearLayout left = statCard(a, labels[i], values[i], hints[i]);
            LinearLayout.LayoutParams lpl = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lpl.rightMargin = Ui.dp(a, 8);
            row.addView(left, lpl);
            if (i + 1 < labels.length) {
                LinearLayout right = statCard(a, labels[i + 1], values[i + 1], hints[i + 1]);
                row.addView(right, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
        }
    }

    public static void addSectionHeader(Activity a, LinearLayout parent, String title, String subtitle) {
        TextView t = Ui.sectionTitle(a, title);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(a, 16);
        parent.addView(t, lp);
        if (subtitle != null && subtitle.length() > 0) {
            LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            sp.topMargin = Ui.dp(a, 2);
            sp.bottomMargin = Ui.dp(a, 6);
            parent.addView(Ui.muted(a, subtitle), sp);
        }
    }

    public static void addPager(Activity a, LinearLayout parent, final int page, final int totalPages, final PagerCb cb) {
        if (totalPages <= 1) return;
        LinearLayout row = Ui.row(a);
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.topMargin = Ui.dp(a, 10);
        Button prev = Ui.smallButton(a, "Sebelumnya", new View.OnClickListener() {
            @Override public void onClick(View v) { if (page > 1) cb.go(page - 1); }
        });
        prev.setEnabled(page > 1);
        prev.setAlpha(page > 1 ? 1f : 0.45f);
        row.addView(prev);
        TextView info = Ui.text(a, "Hal. " + page + " / " + totalPages, 12, Ui.MUTED, false);
        LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        ilp.leftMargin = Ui.dp(a, 8);
        ilp.rightMargin = Ui.dp(a, 8);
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
        lp.bottomMargin = Ui.dp(a, 10);
        parent.addView(group, lp);
        return field;
    }

    public static Spinner wrapSpinner(Activity a, LinearLayout parent, String label, Spinner spinner) {
        LinearLayout group = Ui.fieldGroup(a, label, spinner);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 10);
        parent.addView(group, lp);
        return spinner;
    }

    public static View dateWrap(Activity a, LinearLayout parent, String label, Ui.DateView field) {
        LinearLayout group = Ui.fieldGroup(a, label, field);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 10);
        parent.addView(group, lp);
        return group;
    }

    public static View timeWrap(Activity a, LinearLayout parent, String label, Ui.TimeView field) {
        LinearLayout group = Ui.fieldGroup(a, label, field);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(a, 10);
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
