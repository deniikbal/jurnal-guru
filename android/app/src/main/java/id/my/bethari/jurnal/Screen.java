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
    public void onShow() {
    }

    public void onDestroy() {
    }

    protected int dp(float v) {
        return Ui.dp(host, v);
    }

    protected View errorView(String message, final Runnable retry) {
        LinearLayout box = Ui.card(host);
        box.setBackground(Ui.round(host, Ui.CARD, Ui.DANGER, 8));
        TextView t = Ui.text(host, message, 14, Ui.TEXT, false);
        t.setLineSpacing(0, 1.2f);
        box.addView(t);
        if (retry != null) {
            android.widget.Button b = Ui.button(host, "Coba lagi", true, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    retry.run();
                }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            box.addView(b, lp);
        }
        return box;
    }

    protected View emptyView(String message) {
        LinearLayout box = Ui.card(host);
        TextView t = Ui.text(host, message, 14, Ui.MUTED, false);
        t.setLineSpacing(0, 1.2f);
        box.addView(t);
        return box;
    }
}
