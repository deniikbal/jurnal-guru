package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.DatePicker;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.TimePicker;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * Kumpulan helper komponen UI native sesuai DESIGN.md
 * (navy #1E3A8A, biru muda #F4F6FB, kartu putih radius 16dp bergaris tipis).
 */
public class Ui {
    // Palet gaya portal Rekapin: navy + biru muda, kartu putih bergaris tipis.
    public static final int PETROL = 0xFF1E3A8A;      // c-navy — warna primer
    public static final int PAGE_BG = 0xFFF4F6FB;
    public static final int TABLE_HEADER = 0xFFE5EBF9; // c-navy-soft
    public static final int TEXT = 0xFF101A33;         // ink
    public static final int MUTED = 0xFF55607D;        // ink-2
    public static final int BORDER = 0xFFDFE5F1;
    public static final int CARD = 0xFFFFFFFF;
    public static final int ROW_ALT = 0xFFF8FAFD;
    public static final int MUTED_BG = 0xFFEEF2FA;
    public static final int DANGER = 0xFFD1345B;
    public static final int DANGER_BG = 0xFFFCE7EC;
    public static final int WHITE = 0xFFFFFFFF;
    public static final int HINT = 0xFF5D6883;
    public static final int PETROL_DARK = 0xFF16295F;
    public static final int PETROL_SOFT = 0xFFE5EBF9;
    public static final int BORDER_SOFT = 0xFFE7ECF5;
    public static final int SUCCESS = 0xFF0D9488;      // c-teal
    public static final int SUCCESS_BG = 0xFFDCFBF5;
    public static final int WARNING = 0xFFD97706;      // c-amber
    public static final int WARNING_BG = 0xFFFFF2DC;
    public static final int INFO = 0xFF2563EB;         // c-blue
    public static final int INFO_BG = 0xFFE6EFFF;
    public static final int TERRACOTTA = 0xFFBE3455;   // c-pink
    // Latar tile ikon gaya a-ico: soft pastel dengan ikon warna penuh.
    public static final int TILE_PETROL = 0xFFE5EBF9;     // navy soft
    public static final int TILE_AMBER = 0xFFFFF2DC;
    public static final int TILE_GREEN = 0xFFDCFBF5;      // teal soft
    public static final int TILE_BLUE = 0xFFE6EFFF;
    public static final int TILE_TERRACOTTA = 0xFFFCE7EC; // pink soft

    public interface Submit {
        boolean run();
    }

    public interface DateCb {
        void onDate(String ymd);
    }

    public interface TimeCb {
        void onTime(String hm);
    }

    private static Typeface REGULAR_FONT;
    private static Typeface MEDIUM_FONT;
    private static Typeface BOLD_FONT;

    private static Typeface loadFont(Context c, int res, Typeface fallback) {
        try {
            return c.getResources().getFont(res);
        } catch (Exception e) {
            return fallback;
        }
    }

    public static Typeface fontRegular(Context c) {
        if (REGULAR_FONT == null) {
            REGULAR_FONT = loadFont(c, R.font.google_sans_regular, Typeface.DEFAULT);
        }
        return REGULAR_FONT;
    }

    public static Typeface fontMedium(Context c) {
        if (MEDIUM_FONT == null) {
            MEDIUM_FONT = loadFont(c, R.font.google_sans_medium, Typeface.DEFAULT_BOLD);
        }
        return MEDIUM_FONT;
    }

    public static Typeface fontBold(Context c) {
        if (BOLD_FONT == null) {
            BOLD_FONT = loadFont(c, R.font.google_sans_bold, Typeface.DEFAULT_BOLD);
        }
        return BOLD_FONT;
    }

    public static int dp(Context c, float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    public static GradientDrawable round(Context c, int fill, int stroke, float radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.RECTANGLE);
        g.setColor(fill);
        g.setCornerRadius(dp(c, radiusDp));
        if (stroke != 0) {
            g.setStroke(dp(c, 1), stroke);
        }
        return g;
    }

    public static Drawable pressable(Context c, int fill, int stroke, float radiusDp) {
        return new RippleDrawable(ColorStateList.valueOf(0x1F000000), round(c, fill, stroke, radiusDp), null);
    }

    public static void ripple(View v) {
        Drawable bg = v.getBackground();
        if (bg == null) return;
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x1F000000), bg, null));
        v.setClipToOutline(true);
    }

    public static GradientDrawable bottomRound(Context c, int fill, float radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.RECTANGLE);
        g.setColor(fill);
        float r = dp(c, radiusDp);
        g.setCornerRadii(new float[]{0, 0, 0, 0, r, r, r, r});
        return g;
    }

    public static LinearLayout column(Context c, int padDp) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        int p = dp(c, padDp);
        l.setPadding(p, p, p, p);
        return l;
    }

    public static LinearLayout row(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }

    public static View space(Context c, int dp) {
        View v = new View(c);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(c, dp)));
        return v;
    }

    public static View divider(Context c) {
        View v = new View(c);
        v.setBackgroundColor(BORDER_SOFT);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(c, 1)));
        return v;
    }

    public static View vDivider(Context c) {
        View v = new View(c);
        v.setBackgroundColor(BORDER_SOFT);
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(c, 1), ViewGroup.LayoutParams.MATCH_PARENT));
        return v;
    }

    public static LinearLayout.LayoutParams weightParams(float weight) {
        return new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weight);
    }

    public static LinearLayout.LayoutParams matchWrap(Context c, int topDp, int bottomDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(c, topDp);
        lp.bottomMargin = dp(c, bottomDp);
        return lp;
    }

    public static void add(LinearLayout parent, View child, int topDp, int bottomDp) {
        parent.addView(child, matchWrap(parent.getContext(), topDp, bottomDp));
    }

    public static TextView text(Context c, String s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s == null ? "" : s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setTypeface(bold ? fontMedium(c) : fontRegular(c));
        t.setIncludeFontPadding(false);
        t.setLineSpacing(0, 1.14f);
        return t;
    }

    public static TextView title(Context c, String s) {
        TextView t = text(c, s, 18, TEXT, true);
        t.setTypeface(fontBold(c));
        return t;
    }

    public static TextView sectionTitle(Context c, String s) {
        TextView t = text(c, s, 16, TEXT, true);
        t.setTypeface(fontBold(c));
        return t;
    }

    public static TextView muted(Context c, String s) {
        TextView t = text(c, s, 13, MUTED, false);
        t.setLineSpacing(0, 1.18f);
        return t;
    }

    public static TextView label(Context c, String s) {
        TextView t = text(c, s, 12, MUTED, false);
        t.setTypeface(fontMedium(c));
        return t;
    }

    public static LinearLayout fieldGroup(Context c, String label, View field) {
        LinearLayout g = new LinearLayout(c);
        g.setOrientation(LinearLayout.VERTICAL);
        TextView l = label(c, label);
        g.addView(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(c, 3);
        g.addView(field, lp);
        return g;
    }

    public static LinearLayout card(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setBackground(round(c, CARD, BORDER, 16));
        int p = dp(c, 12);
        l.setPadding(p, p, p, p);
        l.setElevation(dp(c, 1));
        return l;
    }

    public static void tintCompound(Button b, int color) {
        android.graphics.drawable.Drawable[] ds = b.getCompoundDrawables();
        for (android.graphics.drawable.Drawable d : ds) {
            if (d != null) d.setTint(color);
        }
    }

    public static void setIcon(Button b, int resId, int color) {
        b.setCompoundDrawablesWithIntrinsicBounds(resId, 0, 0, 0);
        b.setCompoundDrawablePadding(dp(b.getContext(), 6));
        tintCompound(b, color);
    }

    public static Button tabButton(Context c, String label, boolean active, View.OnClickListener l) {
        Button b = new Button(c);
        b.setAllCaps(false);
        b.setText(label);
        b.setTextSize(12);
        b.setTextColor(active ? WHITE : PETROL);
        b.setTypeface(fontMedium(c));
        b.setIncludeFontPadding(false);
        b.setBackground(pressable(c, active ? PETROL : CARD, active ? 0 : BORDER_SOFT, 8));
        b.setMinHeight(dp(c, 44));
        b.setMinimumHeight(dp(c, 44));
        b.setPadding(dp(c, 4), dp(c, 6), dp(c, 4), dp(c, 6));
        b.setStateListAnimator(null);
        b.setElevation(0);
        b.setSingleLine(true);
        b.setEllipsize(TextUtils.TruncateAt.END);
        b.setOnClickListener(l);
        return b;
    }

    public static Button button(Context c, String label, boolean primary, View.OnClickListener l) {
        Button b = new Button(c);
        b.setAllCaps(false);
        b.setText(label);
        b.setTextSize(14);
        b.setTextColor(primary ? WHITE : PETROL);
        b.setTypeface(fontMedium(c));
        b.setIncludeFontPadding(false);
        b.setBackground(pressable(c, primary ? PETROL : CARD, primary ? 0 : BORDER_SOFT, 8));
        b.setMinHeight(dp(c, 44));
        b.setMinimumHeight(dp(c, 44));
        b.setPadding(dp(c, 12), dp(c, 7), dp(c, 12), dp(c, 7));
        b.setStateListAnimator(null);
        b.setElevation(dp(c, 1));
        if (label != null && label.startsWith("Tambah")) {
            setIcon(b, R.drawable.ic_add, primary ? WHITE : PETROL);
        } else if (label != null && label.startsWith("Muat ulang")) {
            setIcon(b, R.drawable.ic_refresh, primary ? WHITE : PETROL);
        }
        if (l != null) b.setOnClickListener(l);
        return b;
    }

    public static Button smallButton(Context c, String label, View.OnClickListener l) {
        Button b = new Button(c);
        b.setAllCaps(false);
        b.setText(label);
        b.setTextSize(12);
        b.setTextColor(PETROL);
        b.setTypeface(fontMedium(c));
        b.setIncludeFontPadding(false);
        b.setBackground(pressable(c, CARD, BORDER_SOFT, 8));
        b.setMinHeight(dp(c, 44));
        b.setMinimumHeight(dp(c, 44));
        b.setMinimumWidth(dp(c, 44));
        b.setPadding(dp(c, 10), dp(c, 4), dp(c, 10), dp(c, 4));
        b.setStateListAnimator(null);
        b.setElevation(0);
        if (label != null) {
            if ("Edit".equals(label) || "Edit Jurnal".equals(label) || "Isi Nilai".equals(label)) {
                setIcon(b, R.drawable.ic_edit, PETROL);
            } else if ("Hapus".equals(label)) {
                setIcon(b, R.drawable.ic_delete, DANGER);
            } else if ("Muat ulang".equals(label)) {
                setIcon(b, R.drawable.ic_refresh, PETROL);
            } else if (label.startsWith("Tambah")) {
                setIcon(b, R.drawable.ic_add, PETROL);
            }
        }
        if (l != null) b.setOnClickListener(l);
        return b;
    }

    public static Button dangerButton(Context c, String label, View.OnClickListener l) {
        Button b = smallButton(c, label, l);
        b.setTextColor(DANGER);
        tintCompound(b, DANGER);
        return b;
    }

    public static EditText input(Context c, String hint, int inputType) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setHintTextColor(HINT);
        e.setTextSize(15);
        e.setTextColor(TEXT);
        e.setTypeface(fontRegular(c));
        e.setIncludeFontPadding(false);
        e.setInputType(inputType);
        e.setBackground(round(c, CARD, BORDER_SOFT, 10));
        e.setPadding(dp(c, 12), dp(c, 9), dp(c, 12), dp(c, 9));
        e.setMinHeight(dp(c, 46));
        boolean multiline = (inputType & InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0;
        if (multiline) {
            e.setSingleLine(false);
            e.setGravity(Gravity.TOP | Gravity.START);
            e.setMinLines(3);
        } else {
            e.setSingleLine(true);
        }
        return e;
    }

    public static EditText textInput(Context c, String hint) {
        return input(c, hint, InputType.TYPE_CLASS_TEXT);
    }

    public static EditText emailInput(Context c, String hint) {
        return input(c, hint, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
    }

    public static EditText passwordInput(Context c, String hint) {
        return input(c, hint, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
    }

    public static EditText numberInput(Context c, String hint) {
        return input(c, hint, InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
    }

    public static TextView badge(Context c, String text, int fill, int color) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextSize(11);
        t.setTextColor(color);
        t.setTypeface(fontMedium(c));
        t.setIncludeFontPadding(false);
        t.setBackground(round(c, fill, 0, 6));
        t.setPadding(dp(c, 7), dp(c, 3), dp(c, 7), dp(c, 3));
        return t;
    }

    public static android.widget.ImageView icon(Context c, int resId, int sizeDp, int tint) {
        android.widget.ImageView iv = new android.widget.ImageView(c);
        iv.setImageResource(resId);
        iv.setColorFilter(tint);
        iv.setLayoutParams(new LinearLayout.LayoutParams(dp(c, sizeDp), dp(c, sizeDp)));
        return iv;
    }

    public static LinearLayout iconCircle(Context c, int resId, int boxDp, int iconDp, int bgColor, int tint) {
        LinearLayout box = new LinearLayout(c);
        box.setGravity(Gravity.CENTER);
        box.setBackground(round(c, bgColor, 0, boxDp / 2f));
        box.setLayoutParams(new LinearLayout.LayoutParams(dp(c, boxDp), dp(c, boxDp)));
        box.addView(icon(c, resId, iconDp, tint));
        return box;
    }

    public static LinearLayout iconBox(Context c, int resId, int boxDp, int iconDp, int bgColor, int tint) {
        LinearLayout box = new LinearLayout(c);
        box.setGravity(Gravity.CENTER);
        box.setBackground(round(c, bgColor, 0, 10));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(c, boxDp), dp(c, boxDp));
        box.setLayoutParams(lp);
        box.addView(icon(c, resId, iconDp, tint));
        return box;
    }

    public static Spinner spinner(Context c) {
        Spinner sp = new Spinner(c);
        sp.setMinimumHeight(dp(c, 46));
        sp.setPadding(0, 0, 0, 0);
        sp.setBackground(pressable(c, CARD, BORDER_SOFT, 10));
        return sp;
    }

    public static ArrayAdapter<String> adapter(Context c, List<String> labels) {
        return new FontAdapter(c, labels);
    }

    private static class FontAdapter extends ArrayAdapter<String> {
        FontAdapter(Context c, List<String> labels) {
            super(c, android.R.layout.simple_spinner_item, labels);
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            TextView t = convertView instanceof TextView ? (TextView) convertView : new TextView(getContext());
            t.setText(getItem(position) == null ? "" : getItem(position));
            t.setTextSize(15);
            t.setTextColor(TEXT);
            t.setTypeface(fontRegular(getContext()));
            t.setIncludeFontPadding(false);
            t.setSingleLine(true);
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setGravity(Gravity.CENTER_VERTICAL);
            t.setPadding(dp(getContext(), 12), 0, dp(getContext(), 8), 0);
            t.setCompoundDrawablesWithIntrinsicBounds(0, 0, R.drawable.ic_chevron_down, 0);
            t.setCompoundDrawablePadding(dp(getContext(), 8));
            t.setMinHeight(dp(getContext(), 46));
            return t;
        }

        @Override
        public View getDropDownView(int position, View convertView, ViewGroup parent) {
            TextView t = convertView instanceof TextView ? (TextView) convertView : new TextView(getContext());
            t.setText(getItem(position) == null ? "" : getItem(position));
            t.setTextSize(15);
            t.setTextColor(TEXT);
            t.setTypeface(fontRegular(getContext()));
            t.setIncludeFontPadding(false);
            t.setLineSpacing(0, 1.14f);
            t.setCompoundDrawablesWithIntrinsicBounds(0, 0, 0, 0);
            t.setPadding(dp(getContext(), 12), dp(getContext(), 8), dp(getContext(), 12), dp(getContext(), 8));
            t.setBackgroundColor(CARD);
            return t;
        }
    }

    public static void setItems(Spinner sp, List<String> labels, int selected) {
        ArrayAdapter<String> ad = adapter(sp.getContext(), labels);
        sp.setAdapter(ad);
        if (selected >= 0 && selected < labels.size()) {
            sp.setSelection(selected);
        }
    }

    public static int indexOfId(List<Integer> ids, int id) {
        for (int i = 0; i < ids.size(); i++) {
            if (ids.get(i) != null && ids.get(i) == id) return i;
        }
        return 0;
    }

    public static int selectedId(Spinner sp, List<Integer> ids) {
        int p = sp.getSelectedItemPosition();
        if (p < 0 || p >= ids.size()) return -1;
        Integer v = ids.get(p);
        return v == null ? -1 : v;
    }

    public static int selectedInt(Spinner sp, List<Integer> ids) {
        return selectedId(sp, ids);
    }

    /** Field tanggal (yyyy-MM-dd) dengan DatePickerDialog. */
    public static class DateView extends TextView {
        public String value = "";

        public DateView(Context c) {
            super(c);
            setTextSize(15);
            setTextColor(TEXT);
            setTypeface(fontRegular(c));
            setIncludeFontPadding(false);
            setBackground(round(c, CARD, BORDER_SOFT, 10));
            setPadding(dp(c, 12), dp(c, 9), dp(c, 12), dp(c, 9));
            setMinHeight(dp(c, 46));
            setGravity(Gravity.CENTER_VERTICAL);
            setClickable(true);
            setFocusable(true);
        }

        public void setValue(String v) {
            value = v == null ? "" : v;
            if (value.length() == 0) {
                setText("Pilih tanggal");
                setTextColor(HINT);
            } else {
                setText(value);
                setTextColor(TEXT);
            }
        }
    }

    public static DateView dateField(final Activity a, String initial, final DateCb cb) {
        final DateView t = new DateView(a);
        t.setValue(initial);
        t.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Calendar cal = Calendar.getInstance();
                if (t.value.length() >= 10) {
                    try {
                        String[] p = t.value.split("-");
                        cal.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
                    } catch (Exception ignored) {
                    }
                }
                DatePickerDialog d = new DatePickerDialog(a, new DatePickerDialog.OnDateSetListener() {
                    @Override
                    public void onDateSet(DatePicker view, int year, int month, int day) {
                        String ymd = String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, day);
                        t.setValue(ymd);
                        if (cb != null) cb.onDate(ymd);
                    }
                }, cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH));
                d.show();
            }
        });
        return t;
    }

    /** Field jam (HH:MM) dengan TimePickerDialog 24 jam. */
    public static class TimeView extends TextView {
        public String value = "";

        public TimeView(Context c) {
            super(c);
            setTextSize(15);
            setTextColor(TEXT);
            setTypeface(fontRegular(c));
            setIncludeFontPadding(false);
            setBackground(round(c, CARD, BORDER_SOFT, 10));
            setPadding(dp(c, 12), dp(c, 9), dp(c, 12), dp(c, 9));
            setMinHeight(dp(c, 46));
            setGravity(Gravity.CENTER_VERTICAL);
            setClickable(true);
            setFocusable(true);
        }

        public void setValue(String v) {
            value = v == null ? "" : v;
            if (value.length() == 0) {
                setText("Pilih jam");
                setTextColor(HINT);
            } else {
                setText(value);
                setTextColor(TEXT);
            }
        }
    }

    public static TimeView timeField(final Activity a, String initial, final TimeCb cb) {
        final TimeView t = new TimeView(a);
        t.setValue(initial);
        t.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                int hour = 7;
                int minute = 0;
                if (t.value.length() >= 4) {
                    try {
                        String[] p = t.value.split(":");
                        hour = Integer.parseInt(p[0]);
                        minute = Integer.parseInt(p[1]);
                    } catch (Exception ignored) {
                    }
                }
                TimePickerDialog d = new TimePickerDialog(a, new TimePickerDialog.OnTimeSetListener() {
                    @Override
                    public void onTimeSet(TimePicker view, int h, int m) {
                        String hm = String.format(Locale.US, "%02d:%02d", h, m);
                        t.setValue(hm);
                        if (cb != null) cb.onTime(hm);
                    }
                }, hour, minute, true);
                d.show();
            }
        });
        return t;
    }

    public static AlertDialog formDialog(Activity a, String title, View content, String positive, final Submit submit) {
        ScrollView sv = new ScrollView(a);
        int pad = dp(a, 14);
        sv.setPadding(pad, dp(a, 2), pad, dp(a, 2));
        sv.addView(content);
        final AlertDialog d = new AlertDialog.Builder(a)
                .setTitle(title)
                .setView(sv)
                .setNegativeButton("Batal", null)
                .setPositiveButton(positive, null)
                .create();
        d.show();
        styleDialog(d);
        d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (submit.run()) d.dismiss();
            }
        });
        return d;
    }

    private static void styleDialog(AlertDialog d) {
        if (d == null) return;
        Context c = d.getContext();
        android.widget.Button positive = d.getButton(AlertDialog.BUTTON_POSITIVE);
        if (positive != null) {
            positive.setAllCaps(false);
            positive.setTypeface(fontMedium(c));
            positive.setTextSize(14);
        }
        android.widget.Button negative = d.getButton(AlertDialog.BUTTON_NEGATIVE);
        if (negative != null) {
            negative.setAllCaps(false);
            negative.setTypeface(fontMedium(c));
            negative.setTextSize(14);
        }
    }

    public static void confirm(Activity a, String title, String message, String positive, final Runnable onYes) {
        AlertDialog d = new AlertDialog.Builder(a)
                .setTitle(title)
                .setMessage(message)
                .setNegativeButton("Batal", null)
                .setPositiveButton(positive, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        if (onYes != null) onYes.run();
                    }
                })
                .show();
        styleDialog(d);
    }

    public static void alert(Activity a, String title, String message) {
        AlertDialog d = new AlertDialog.Builder(a)
                .setTitle(title)
                .setMessage(message)
                .setPositiveButton("Tutup", null)
                .show();
        styleDialog(d);
    }

    /** Bungkus konten agar bisa digulir vertikal. */
    public static ScrollView scroll(Context c, View content) {
        ScrollView sv = new ScrollView(c);
        sv.setBackgroundColor(PAGE_BG);
        sv.setFillViewport(true);
        sv.addView(content, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return sv;
    }

    // ---------- Util JSON ----------

    public static String str(JSONObject o, String key) {
        if (o == null || !o.has(key) || o.isNull(key)) return "";
        return o.optString(key, "");
    }

    public static int intVal(JSONObject o, String key, int def) {
        if (o == null || !o.has(key) || o.isNull(key)) return def;
        return o.optInt(key, def);
    }

    public static double doubleVal(JSONObject o, String key, double def) {
        if (o == null || !o.has(key) || o.isNull(key)) return def;
        double d = o.optDouble(key, Double.NaN);
        return Double.isNaN(d) ? def : d;
    }

    public static String num(double v) {
        if (Double.isNaN(v) || Double.isInfinite(v)) return "-";
        if (Math.abs(v - Math.rint(v)) < 0.005) {
            return String.valueOf((long) Math.rint(v));
        }
        return String.format(Locale.US, "%.2f", v);
    }

    public static String numField(JSONObject o, String key) {
        if (o == null || !o.has(key) || o.isNull(key)) return "-";
        double d = o.optDouble(key, Double.NaN);
        if (Double.isNaN(d)) return "-";
        return num(d);
    }

    public static String avgField(JSONObject o, String key) {
        if (o == null || !o.has(key) || o.isNull(key)) return "-";
        double d = o.optDouble(key, Double.NaN);
        if (Double.isNaN(d)) return "-";
        return num(d);
    }

    public static double parseDouble(String s) {
        if (s == null) return Double.NaN;
        String v = s.trim().replace(',', '.');
        if (v.length() == 0) return Double.NaN;
        try {
            return Double.parseDouble(v);
        } catch (Exception e) {
            return Double.NaN;
        }
    }

    public static String scoreCell(JSONArray arr, int index) {
        if (arr == null || index < 0 || index >= arr.length()) return "";
        if (arr.isNull(index)) return "";
        double d = arr.optDouble(index, Double.NaN);
        if (Double.isNaN(d)) return "";
        return num(d);
    }

    public static String shortDate(String ymd) {
        if (ymd == null) return "";
        String[] p = ymd.split("-");
        if (p.length == 3) {
            return p[2] + "/" + p[1];
        }
        return ymd;
    }

    public static String longDate(String ymd) {
        if (ymd == null || ymd.length() < 10) return ymd == null ? "" : ymd;
        String[] p = ymd.split("-");
        if (p.length < 3) return ymd;
        String[] bln = {"Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"};
        int m;
        try {
            m = Integer.parseInt(p[1]) - 1;
        } catch (Exception e) {
            return ymd;
        }
        if (m < 0 || m > 11) return ymd;
        return Integer.parseInt(p[2]) + " " + bln[m] + " " + p[0];
    }

    // ---------- Tabel ----------

    private static TextView cell(Context c, String s, int widthDp, boolean header) {
        TextView t = new TextView(c);
        t.setText(s == null ? "" : s);
        t.setTextSize(12);
        t.setTextColor(header ? PETROL : TEXT);
        t.setTypeface(header ? fontMedium(c) : fontRegular(c));
        t.setIncludeFontPadding(false);
        t.setLineSpacing(0, 1.14f);
        t.setPadding(dp(c, 7), dp(c, 7), dp(c, 7), dp(c, 7));
        t.setLayoutParams(new LinearLayout.LayoutParams(dp(c, widthDp), ViewGroup.LayoutParams.WRAP_CONTENT));
        return t;
    }

    /** Tabel data dengan scroll horizontal. Kolom pertama lebih lebar. */
    public static View gridTable(Context c, String[] headers, List<String[]> rows, int firstWidthDp, int colWidthDp) {
        LinearLayout table = new LinearLayout(c);
        table.setOrientation(LinearLayout.VERTICAL);

        LinearLayout hr = new LinearLayout(c);
        hr.setOrientation(LinearLayout.HORIZONTAL);
        hr.setBackgroundColor(TABLE_HEADER);
        for (int i = 0; i < headers.length; i++) {
            hr.addView(cell(c, headers[i], i == 0 ? firstWidthDp : colWidthDp, true));
        }
        table.addView(hr);

        for (int r = 0; r < rows.size(); r++) {
            String[] vals = rows.get(r);
            LinearLayout rr = new LinearLayout(c);
            rr.setOrientation(LinearLayout.HORIZONTAL);
            rr.setBackgroundColor(r % 2 == 0 ? CARD : ROW_ALT);
            for (int i = 0; i < headers.length; i++) {
                rr.addView(cell(c, i < vals.length ? vals[i] : "", i == 0 ? firstWidthDp : colWidthDp, false));
            }
            table.addView(rr);
            View div = new View(c);
            div.setBackgroundColor(BORDER);
            table.addView(div, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(c, 1)));
        }

        HorizontalScrollView h = new HorizontalScrollView(c);
        h.setHorizontalScrollBarEnabled(true);
        h.setBackground(round(c, CARD, BORDER, 8));
        h.addView(table);
        return h;
    }

    /** Tabel rekap nilai: kolom penilaian + baris siswa + rata-rata. */
    public static View rekapTable(Context c, JSONArray columns, JSONArray rows) {
        int colCount = columns == null ? 0 : columns.length();
        String[] headers = new String[colCount + 2];
        headers[0] = "Nama siswa";
        for (int i = 0; i < colCount; i++) {
            JSONObject col = columns.optJSONObject(i);
            String group = str(col, "group");
            String label = str(col, "label");
            String date = shortDate(str(col, "date"));
            String h;
            if (group.length() > 0 && !group.equals(label)) {
                h = group + "\n" + label + "\n" + date;
            } else {
                h = label + "\n" + date;
            }
            headers[i + 1] = h;
        }
        headers[colCount + 1] = "Rata-rata";

        List<String[]> out = new ArrayList<String[]>();
        int rowCount = rows == null ? 0 : rows.length();
        for (int r = 0; r < rowCount; r++) {
            JSONObject row = rows.optJSONObject(r);
            if (row == null) continue;
            String[] vals = new String[colCount + 2];
            vals[0] = str(row, "name");
            JSONArray sc = row.optJSONArray("scores");
            for (int i = 0; i < colCount; i++) {
                vals[i + 1] = scoreCell(sc, i);
            }
            vals[colCount + 1] = numField(row, "average");
            out.add(vals);
        }
        return gridTable(c, headers, out, 140, 84);
    }
}
