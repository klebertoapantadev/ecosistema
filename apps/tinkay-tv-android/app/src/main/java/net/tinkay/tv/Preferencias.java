package net.tinkay.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Clave del kiosco y opciones de la app guardadas en el televisor. */
final class Preferencias {

    private static final String ARCHIVO = "tinkay_tv";
    private static final String CLAVE = "clave_kiosco";
    private static final String ABRIR_AL_ENCENDER = "abrir_al_encender";
    private static final Pattern PATRON_CLAVE = Pattern.compile("[?&](?:key|token)=([A-Za-z0-9_-]+)");

    private Preferencias() {
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(ARCHIVO, Context.MODE_PRIVATE);
    }

    static String clave(Context c) {
        return prefs(c).getString(CLAVE, "");
    }

    static boolean estaConfigurada(Context c) {
        return !clave(c).isEmpty();
    }

    static boolean abrirAlEncender(Context c) {
        return prefs(c).getBoolean(ABRIR_AL_ENCENDER, true);
    }

    static void guardar(Context c, String clave, boolean abrirAlEncender) {
        prefs(c).edit()
                .putString(CLAVE, clave)
                .putBoolean(ABRIR_AL_ENCENDER, abrirAlEncender)
                .apply();
    }

    /** Página que abre la app: el kiosco del taller con su clave (o un enlace de tinkay.net). */
    static String url(Context c) {
        String valor = clave(c);
        if (valor.startsWith("https://")) {
            return valor;
        }
        return BuildConfig.URL_BASE + "/tv-taller?key=" + Uri.encode(valor);
    }

    /**
     * Acepta la clave sola («a1b2c3…») o el enlace completo del kiosco
     * («https://www.tinkay.net/tv-taller?key=a1b2c3…»). Devuelve "" si no es válido.
     */
    static String normalizar(String texto) {
        String t = texto == null ? "" : texto.trim();
        Matcher m = PATRON_CLAVE.matcher(t);
        if (m.find()) {
            return m.group(1);
        }
        if (t.startsWith("https://")) {
            Uri uri = Uri.parse(t);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
            return host.equals("tinkay.net") || host.endsWith(".tinkay.net") ? t : "";
        }
        String clave = t.replaceAll("[^A-Za-z0-9_-]", "");
        return clave.length() >= 12 ? clave : "";
    }
}
