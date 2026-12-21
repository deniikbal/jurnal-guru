package id.my.bethari.jurnal;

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
        LinearLayout body = Ui.column(host, 24);
        body.setPadding(dp(24), dp(48), dp(24), dp(24));

        TextView brand = Ui.text(host, "Jurnal Guru", 28, Ui.PETROL, true);
        body.addView(brand);

        TextView sub = Ui.text(host, "Jurnal mengajar, kehadiran, dan penilaian siswa dalam satu aplikasi.", 14, Ui.MUTED, false);
        sub.setLineSpacing(0, 1.2f);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = dp(6);
        subLp.bottomMargin = dp(24);
        body.addView(sub, subLp);

        LinearLayout card = Ui.card(host);
        card.setPadding(dp(16), dp(16), dp(16), dp(16));

        TextView cardTitle = Ui.sectionTitle(host, "Masuk ke akun Anda");
        Ui.add(card, cardTitle, 0, 12);

        email = Ui.emailInput(host, "Email");
        Ui.add(card, Ui.fieldGroup(host, "Email", email), 0, 12);

        password = Ui.passwordInput(host, "Password");
        Ui.add(card, Ui.fieldGroup(host, "Password", password), 0, 12);

        error = Ui.text(host, "", 13, Ui.DANGER, false);
        error.setVisibility(View.GONE);
        Ui.add(card, error, 0, 8);

        submit = Ui.button(host, "Masuk", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                doLogin();
            }
        });
        card.addView(submit, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        body.addView(card);

        TextView note = Ui.muted(host, "Gunakan email dan password yang sama seperti saat masuk di web. Akun yang dinonaktifkan tidak dapat masuk.");
        LinearLayout.LayoutParams noteLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        noteLp.topMargin = dp(18);
        body.addView(note, noteLp);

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
