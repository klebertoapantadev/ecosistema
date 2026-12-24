package net.tinkay.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * Tinkay TV: abre la pantalla del taller (kiosco) a pantalla completa, sin barra de navegador,
 * con la pantalla siempre encendida, música sin tocar la pantalla y recarga sola si se cae el internet.
 */
public class MainActivity extends Activity {

    private static final int PEDIDO_CONFIGURAR = 1;
    private static final long ESPERA_REINTENTO_MS = 15000;
    private static final int LLENAR = ViewGroup.LayoutParams.MATCH_PARENT;

    /** El botón Atrás del control se envía primero a la página como «Escape» (cierra ventanas abiertas). */
    private static final String JS_ATRAS =
            "(function(){try{var t=document.activeElement||document.body||document;"
                    + "var e=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true});"
                    + "t.dispatchEvent(e);return e.defaultPrevented?'1':'0';}catch(x){return '0';}})()";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout raiz;
    private WebView web;
    private TextView aviso;
    private View vistaPantallaCompleta;
    private WebChromeClient.CustomViewCallback callbackPantallaCompleta;
    private boolean errorPrincipal = false;

    private final Runnable reintentar = new Runnable() {
        @Override
        public void run() {
            if (web != null && errorPrincipal) {
                cargar();
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.BLACK);
        setContentView(raiz);

        aviso = new TextView(this);
        aviso.setTextColor(Color.WHITE);
        aviso.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        aviso.setGravity(Gravity.CENTER);
        aviso.setBackgroundColor(Color.argb(220, 0, 0, 0));
        aviso.setVisibility(View.GONE);

        crearWebView();

        if (Preferencias.estaConfigurada(this)) {
            cargar();
        } else {
            abrirConfiguracion(true);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void crearWebView() {
        if (web != null) {
            raiz.removeView(web);
            web.destroy();
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " TinkayTV/" + BuildConfig.VERSION_NAME);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);

        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.setWebViewClient(new ClienteWeb());
        web.setWebChromeClient(new ClienteChrome());

        raiz.addView(web, 0, new FrameLayout.LayoutParams(LLENAR, LLENAR));
        if (aviso.getParent() == null) {
            raiz.addView(aviso, new FrameLayout.LayoutParams(LLENAR, LLENAR));
        }
        web.requestFocus();
    }

    private void cargar() {
        handler.removeCallbacks(reintentar);
        errorPrincipal = false;
        mostrarAviso("Cargando Tinkay…");
        web.loadUrl(Preferencias.url(this));
    }

    private void mostrarAviso(String texto) {
        aviso.setText(texto);
        aviso.setVisibility(View.VISIBLE);
    }

    private void ocultarAviso() {
        aviso.setVisibility(View.GONE);
        if (web != null) {
            web.requestFocus();
        }
    }

    private void falloCarga() {
        errorPrincipal = true;
        mostrarAviso("Sin conexión con Tinkay.\nSe vuelve a intentar en unos segundos…");
        handler.removeCallbacks(reintentar);
        handler.postDelayed(reintentar, ESPERA_REINTENTO_MS);
    }

    /** Solo páginas web; enlaces a otras apps (WhatsApp, Play Store…) se ignoran en el televisor. */
    private boolean manejarUrl(Uri uri) {
        String esquema = uri == null || uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        return !(esquema.equals("https") || esquema.equals("http"));
    }

    private class ClienteWeb extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return manejarUrl(request.getUrl());
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return manejarUrl(Uri.parse(url));
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            errorPrincipal = false;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (!errorPrincipal) {
                ocultarAviso();
            }
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                falloCarga();
            }
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
            if (Build.VERSION.SDK_INT < 23) {
                falloCarga();
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
            if (request.isForMainFrame() && errorResponse.getStatusCode() >= 500) {
                falloCarga();
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // El navegador interno se cerró (memoria del televisor): se vuelve a abrir la página
            handler.post(new Runnable() {
                @Override
                public void run() {
                    crearWebView();
                    cargar();
                }
            });
            return true;
        }
    }

    private class ClienteChrome extends WebChromeClient {
        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (vistaPantallaCompleta != null) {
                callback.onCustomViewHidden();
                return;
            }
            vistaPantallaCompleta = view;
            callbackPantallaCompleta = callback;
            raiz.addView(view, new FrameLayout.LayoutParams(LLENAR, LLENAR));
            web.setVisibility(View.GONE);
        }

        @Override
        public void onHideCustomView() {
            salirPantallaCompleta();
        }

        @Override
        public Bitmap getDefaultVideoPoster() {
            // Sin el ícono gris de «play» mientras carga un video
            return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        }
    }

    private void salirPantallaCompleta() {
        if (vistaPantallaCompleta == null) {
            return;
        }
        raiz.removeView(vistaPantallaCompleta);
        vistaPantallaCompleta = null;
        web.setVisibility(View.VISIBLE);
        if (callbackPantallaCompleta != null) {
            callbackPantallaCompleta.onCustomViewHidden();
            callbackPantallaCompleta = null;
        }
        web.requestFocus();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_MENU) {
            if (event.getAction() == KeyEvent.ACTION_UP) {
                mostrarMenu();
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onBackPressed() {
        if (vistaPantallaCompleta != null) {
            salirPantallaCompleta();
            return;
        }
        if (web == null || errorPrincipal) {
            mostrarMenu();
            return;
        }
        // Primero la página (cerrar una ventana o el buscador); si no lo usa: atrás o menú
        web.evaluateJavascript(JS_ATRAS, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String resultado) {
                if (resultado != null && resultado.contains("1")) {
                    return;
                }
                if (web.canGoBack()) {
                    web.goBack();
                } else {
                    mostrarMenu();
                }
            }
        });
    }

    private void mostrarMenu() {
        final String[] opciones = {
                "Seguir viendo",
                "Recargar la pantalla",
                "Cambiar la clave del kiosco",
                "Salir de Tinkay TV"
        };
        new AlertDialog.Builder(this)
                .setTitle("Tinkay TV")
                .setItems(opciones, (dialogo, cual) -> {
                    if (cual == 1) {
                        cargar();
                    } else if (cual == 2) {
                        abrirConfiguracion(false);
                    } else if (cual == 3) {
                        finish();
                    }
                })
                .show();
    }

    private void abrirConfiguracion(boolean primeraVez) {
        Intent intent = new Intent(this, ConfiguracionActivity.class);
        intent.putExtra(ConfiguracionActivity.EXTRA_PRIMERA_VEZ, primeraVez);
        startActivityForResult(intent, PEDIDO_CONFIGURAR);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PEDIDO_CONFIGURAR) {
            return;
        }
        if (resultCode == RESULT_OK) {
            cargar();
        } else if (!Preferencias.estaConfigurada(this)) {
            finish();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        ocultarBarrasSistema();
        if (web != null) {
            web.onResume();
            web.resumeTimers();
        }
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (web != null) {
            raiz.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void ocultarBarrasSistema() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
}
