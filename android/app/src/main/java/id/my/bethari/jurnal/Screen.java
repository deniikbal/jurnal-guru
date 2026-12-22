package id.my.bethari.jurnal;

import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

public abstract class Screen {
    protected final MainActivity host;
    protected final Api api;
    protected View rootView;

    public Screen(MainActivity host) {
        this.host = host;
        this.api = host.api;
    }

    public abstract String title();

    public abstract View createView();

    /** Dipanggil saat layar kembali menjadi layar teratas (setelah pop). */
    public void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
    }

    public void onShow() {
    }

    public void onDestroy() {
    }

    protected int dp(float v) {
        return Ui.dp(host, v);
    }

    protected View errorView(String message, final Runnable retry) {
        LinearLayout box = Ui.card(host);
        box.setBackground(Ui.round(host, Ui.CARD, Ui.DANGER, 16));
        box.setGravity(android.view.Gravity.CENTER);
        box.setPadding(dp(14), dp(16), dp(14), dp(16));
        box.addView(Ui.iconBox(host, R.drawable.ic_error, 38, 21, Ui.DANGER_BG, Ui.DANGER));
        TextView title = Ui.text(host, "Data gagal dimuat", 15, Ui.TEXT, true);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tp.topMargin = dp(6);
        box.addView(title, tp);
        TextView t = Ui.text(host, message, 13, Ui.MUTED, false);
        t.setLineSpacing(0, 1.2f);
        t.setGravity(android.view.Gravity.CENTER);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        mp.topMargin = dp(4);
        box.addView(t, mp);
        if (retry != null) {
            android.widget.Button b = Ui.button(host, "Coba lagi", true, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    retry.run();
                }
            });
            Ui.setIcon(b, R.drawable.ic_refresh, Ui.WHITE);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            box.addView(b, lp);
        }
        return box;
    }

    protected View emptyView(String message) {
        LinearLayout box = Ui.card(host);
        box.setGravity(android.view.Gravity.CENTER);
        box.setPadding(dp(14), dp(16), dp(14), dp(16));
        box.addView(Ui.iconBox(host, R.drawable.ic_journal, 38, 21, Ui.TILE_PETROL, Ui.PETROL));
        TextView t = Ui.text(host, message, 13, Ui.MUTED, false);
        t.setLineSpacing(0, 1.2f);
        t.setGravity(android.view.Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(6);
        box.addView(t, lp);
        return box;
    }
}
