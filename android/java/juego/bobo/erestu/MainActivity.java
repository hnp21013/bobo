package juego.bobo.erestu;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.window.OnBackInvokedDispatcher;

import java.util.Arrays;
import java.util.Locale;

/**
 * Una ventana a pantalla completa con el juego dentro. Todo está en assets/index.html; aquí solo se
 * hace lo que una página no puede: esconder las barras, atender el botón de atrás y avisar de lo que
 * tapa la cámara.
 */
public class MainActivity extends Activity {

    private WebView web;

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);

        if (Build.VERSION.SDK_INT >= 28) {
            // También se dibuja alrededor de la cámara; el juego ya deja libre ese hueco.
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                return true; // que no salga el menú de copiar y pegar
            }
        });

        WebSettings ajustes = web.getSettings();
        ajustes.setJavaScriptEnabled(true);
        ajustes.setDomStorageEnabled(true); // aquí se guardan los jugadores y sus niveles
        ajustes.setMediaPlaybackRequiresUserGesture(false);
        ajustes.setSupportZoom(false);

        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets huecos) {
                if (Build.VERSION.SDK_INT >= 28) avisaDeLaCamara(huecos.getDisplayCutout());
                return huecos;
            }
        });
        if (Build.VERSION.SDK_INT >= 29) web.addOnLayoutChangeListener(new BordesLibres());

        setContentView(web);
        if (Build.VERSION.SDK_INT >= 33) Atras33.registra(this);
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Le dice al juego cuánto tapa la cámara por cada lado, en píxeles de CSS. */
    private void avisaDeLaCamara(DisplayCutout corte) {
        if (corte == null) return;
        float d = getResources().getDisplayMetrics().density;
        final String js = String.format(Locale.ROOT,
                "(function p(n){var s=document.getElementById('seguro');"
                        + "if(!s||!window.bobo){if(n)setTimeout(p,100,n-1);return}"
                        + "s.style.padding='%.1fpx %.1fpx %.1fpx %.1fpx';"
                        + "window.dispatchEvent(new Event('resize'))})(50)",
                corte.getSafeInsetTop() / d, corte.getSafeInsetRight() / d,
                corte.getSafeInsetBottom() / d, corte.getSafeInsetLeft() / d);
        web.post(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript(js, null);
            }
        });
    }

    private void escondeBarras() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean conFoco) {
        super.onWindowFocusChanged(conFoco);
        if (conFoco) escondeBarras();
    }

    /** "Atrás" lo decide el juego: pausa, vuelve al menú... Solo si ya no hay a dónde volver, se sale. */
    void atras() {
        web.evaluateJavascript("window.boboAtras ? boboAtras() : false", new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String atendido) {
                if (!"true".equals(atendido)) moveTaskToBack(true);
            }
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        atras(); // hasta Android 12
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** En clases aparte, para que los Android antiguos ni miren lo que no conocen. */
    private static final class Atras33 {
        static void registra(final MainActivity a) {
            a.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    new android.window.OnBackInvokedCallback() {
                        @Override
                        public void onBackInvoked() {
                            a.atras();
                        }
                    });
        }
    }

    /** Deslizar el dedo cerca del borde mueve a Bobo en vez de contar como gesto de "atrás". */
    private static final class BordesLibres implements View.OnLayoutChangeListener {
        @Override
        public void onLayoutChange(View v, int i, int ar, int d, int ab, int i0, int ar0, int d0, int ab0) {
            float dp = v.getResources().getDisplayMetrics().density;
            int ancho = Math.round(40 * dp);
            int alto = Math.round(200 * dp); // lo máximo que permite Android por cada lado
            int y = Math.round((ab - ar) * 0.22f);
            v.setSystemGestureExclusionRects(Arrays.asList(
                    new Rect(0, y, ancho, y + alto),
                    new Rect(d - i - ancho, y, d - i, y + alto)));
        }
    }
}
