package id.my.bethari.jurnal;

import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

public class LoginScreen extends Screen {
    private EditText email;
    private EditText password;
    private TextView error;
    private android.widget.Button submit;

    public LoginScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Masuk";
    }

    @Override
    public View createView() {
        LinearLayout body = Ui.column(host, 0);
        body.setBackgroundColor(Ui.PAGE_BG);

        // Hero petrol: identitas aplikasi
        LinearLayout hero = Ui.column(host, 0);
        hero.setBackground(Ui.bottomRound(host, Ui.PETROL, 26));
        hero.setPadding(dp(24), dp(42), dp(24), dp(30));
        LinearLayout logoBox = Ui.iconBox(host, R.drawable.ic_journal, 52, 28, 0x26FFFFFF, Ui.WHITE);
        hero.addView(logoBox, new LinearLayout.LayoutParams(dp(52), dp(52)));
        TextView brand = Ui.text(host, "Jurnal Guru", 27, Ui.WHITE, true);
        brand.setTypeface(Ui.fontBold(host));
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        blp.topMargin = dp(14);
        hero.addView(brand, blp);
        TextView sub = Ui.text(host, "Jadwal mengajar, kehadiran, jurnal, dan penilaian siswa dalam satu aplikasi.", 13, 0xD9FFFFFF, false);
        sub.setLineSpacing(0, 1.25f);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.topMargin = dp(6);
        hero.addView(sub, slp);
        body.addView(hero);

        LinearLayout wrap = Ui.column(host, 16);
        body.addView(wrap, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        LinearLayout card = Ui.card(host);
        card.setPadding(dp(18), dp(18), dp(18), dp(18));
        card.setElevation(dp(2));
        TextView cardTitle = Ui.sectionTitle(host, "Masuk ke akun Anda");
        card.addView(cardTitle);
        TextView cardSub = Ui.muted(host, "Gunakan akun yang sama dengan web Jurnal Guru.");
        LinearLayout.LayoutParams cslp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cslp.topMargin = dp(3);
        cslp.bottomMargin = dp(14);
        card.addView(cardSub, cslp);

        email = Ui.emailInput(host, "nama@sekolah.id");
        card.addView(Ui.fieldGroup(host, "Email", email));

        password = Ui.passwordInput(host, "Masukkan password");
        LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        plp.topMargin = dp(12);
        card.addView(Ui.fieldGroup(host, "Password", password), plp);

        error = Ui.text(host, "", 13, Ui.DANGER, false);
        error.setBackground(Ui.round(host, Ui.DANGER_BG, 0, 8));
        error.setPadding(dp(12), dp(10), dp(12), dp(10));
        error.setLineSpacing(0, 1.15f);
        error.setVisibility(View.GONE);
        LinearLayout.LayoutParams errLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        errLp.topMargin = dp(12);
        card.addView(error, errLp);

        submit = Ui.button(host, "Masuk", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                doLogin();
            }
        });
        LinearLayout.LayoutParams sbLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sbLp.topMargin = dp(14);
        card.addView(submit, sbLp);
        wrap.addView(card);

        TextView note = Ui.muted(host, "Akun yang dinonaktifkan tidak dapat masuk. Hubungi admin sekolah bila perlu bantuan.");
        note.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(14);
        wrap.addView(note, nlp);

        ScrollView sv = Ui.scroll(host, body);
        return sv;
    }

    private void showError(String message) {
        error.setText(message);
        error.setVisibility(View.VISIBLE);
    }

    private void doLogin() {
        final String e = email.getText().toString().trim();
        final String p = password.getText().toString();
        if (e.length() == 0) {
            showError("Email wajib diisi.");
            email.requestFocus();
            return;
        }
        if (p.length() == 0) {
            showError("Password wajib diisi.");
            password.requestFocus();
            return;
        }
        error.setVisibility(View.GONE);
        submit.setEnabled(false);
        submit.setText("Memproses...");
        host.showLoading("Memeriksa akun...");

        try {
            JSONObject body = new JSONObject();
            body.put("email", e);
            body.put("password", p);
            api.post("/login", body, new Api.Cb() {
                @Override
                public void ok(JSONObject res) {
                    host.hideLoading();
                    submit.setEnabled(true);
                    submit.setText("Masuk");
                    if (Ui.str(res, "token").length() == 0) {
                        showError("Respons server tidak lengkap. Coba lagi.");
                        return;
                    }
                    api.saveSession(res);
                    host.showRoot(new DashboardScreen(host));
                }

                @Override
                public void fail(String message) {
                    host.hideLoading();
                    submit.setEnabled(true);
                    submit.setText("Masuk");
                    showError(message);
                }
            });
        } catch (Exception ex) {
            host.hideLoading();
            submit.setEnabled(true);
            submit.setText("Masuk");
            showError("Terjadi kesalahan. Coba lagi.");
        }
    }
}
