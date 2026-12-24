package net.tinkay.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Primera vez (o desde el menú): escribir la clave del kiosco del taller. */
public class ConfiguracionActivity extends Activity {

    static final String EXTRA_PRIMERA_VEZ = "primera_vez";

    private EditText campoClave;
    private CheckBox abrirAlEncender;
    private TextView error;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        boolean primeraVez = getIntent().getBooleanExtra(EXTRA_PRIMERA_VEZ, false);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.rgb(16, 24, 20));

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_VERTICAL);
        int margen = dp(56);
        col.setPadding(margen, dp(32), margen, dp(32));
        scroll.addView(col, new ScrollView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView titulo = texto("Configurar Tinkay TV", 30, Color.WHITE);
        titulo.setTypeface(Typeface.DEFAULT_BOLD);
        col.addView(titulo);

        TextView ayuda = texto(
                "Escriba la clave del kiosco del taller. La encuentra en el panel de Tinkay, en el control "
                        + "remoto de la TV del taller, sección «Enlace Kiosco Smart TV» (debe estar activado): son las "
                        + "24 letras y números que van después de «key=».\n\n"
                        + "También puede pegar el enlace completo. Para escribir más fácil, use el teclado de la app "
                        + "Google TV en su celular.",
                18, Color.rgb(210, 220, 214));
        ayuda.setPadding(0, dp(12), 0, dp(20));
        col.addView(ayuda);

        campoClave = new EditText(this);
        campoClave.setSingleLine(true);
        campoClave.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
                | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        campoClave.setHint("Clave o enlace del kiosco");
        campoClave.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        campoClave.setTextColor(Color.WHITE);
        campoClave.setHintTextColor(Color.GRAY);
        campoClave.setImeOptions(EditorInfo.IME_ACTION_DONE);
        campoClave.setText(Preferencias.clave(this));
        campoClave.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override
            public boolean onEditorAction(TextView v, int actionId, KeyEvent event) {
                if (actionId == EditorInfo.IME_ACTION_DONE) {
                    guardar();
                    return true;
                }
                return false;
            }
        });
        col.addView(campoClave);

        abrirAlEncender = new CheckBox(this);
        abrirAlEncender.setText("Abrir Tinkay TV cuando se encienda el televisor");
        abrirAlEncender.setTextColor(Color.WHITE);
        abrirAlEncender.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        abrirAlEncender.setChecked(Preferencias.abrirAlEncender(this));
        abrirAlEncender.setPadding(0, dp(8), 0, dp(8));
        col.addView(abrirAlEncender);

        error = texto("", 18, Color.rgb(252, 165, 165));
        error.setVisibility(View.GONE);
        col.addView(error);

        LinearLayout botones = new LinearLayout(this);
        botones.setOrientation(LinearLayout.HORIZONTAL);
        botones.setPadding(0, dp(16), 0, 0);

        Button guardar = new Button(this);
        guardar.setText("Guardar y abrir");
        guardar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                guardar();
            }
        });
        botones.addView(guardar);

        if (!primeraVez) {
            Button cancelar = new Button(this);
            cancelar.setText("Cancelar");
            cancelar.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    setResult(RESULT_CANCELED);
                    finish();
                }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.leftMargin = dp(16);
            botones.addView(cancelar, lp);
        }
        col.addView(botones);

        setContentView(scroll);
        campoClave.requestFocus();
    }

    private void guardar() {
        String valor = Preferencias.normalizar(campoClave.getText().toString());
        if (valor.isEmpty()) {
            error.setText("La clave no es válida. Revise que tenga todas las letras y números del enlace del kiosco.");
            error.setVisibility(View.VISIBLE);
            campoClave.requestFocus();
            return;
        }
        boolean abrir = abrirAlEncender.isChecked();
        Preferencias.guardar(this, valor, abrir);

        if (abrir && Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            new AlertDialog.Builder(this)
                    .setTitle("Abrir al encender")
                    .setMessage("Para que Tinkay TV se abra sola cuando el televisor se reinicia, Android pide "
                            + "permitir «Mostrar sobre otras apps» para Tinkay TV. ¿Abrir ese ajuste ahora?")
                    .setPositiveButton("Abrir ajuste", (d, w) -> {
                        abrirAjustePermiso();
                        terminar();
                    })
                    .setNegativeButton("Ahora no", (d, w) -> terminar())
                    .setOnCancelListener(d -> terminar())
                    .show();
            return;
        }
        terminar();
    }

    private void abrirAjustePermiso() {
        try {
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this,
                    "Este televisor no tiene ese ajuste: abra Tinkay TV desde el inicio.",
                    Toast.LENGTH_LONG).show();
        }
    }

    private void terminar() {
        setResult(RESULT_OK);
        finish();
    }

    private TextView texto(String contenido, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(contenido);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        return t;
    }

    private int dp(int valor) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, valor, getResources().getDisplayMetrics()));
    }
}
