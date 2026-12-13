package app.nyx.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.media3.ui.PlayerView;

/** Casca do Nyx no Fire TV: o app web numa WebView transparente, com o vídeo do ExoPlayer atrás. */
public class MainActivity extends Activity {
    private WebView web;
    private AvPlayer player;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        PlayerView video = new PlayerView(this);
        video.setUseController(false);
        video.setFocusable(false);
        root.addView(video);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web);
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // o layout é fixo em 1920×1080 (meta viewport): a WebView reduz para caber na tela
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        // O app abre via file://, como na Samsung, e fala direto com o provedor (que não manda CORS).
        // Só carrega páginas do próprio pacote.
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);

        player = new AvPlayer(this, video, this::emit);
        web.addJavascriptInterface(player, "NyxAvplay");
        web.addJavascriptInterface(new Shell(), "NyxShell");
        // Sem um WebViewClient o Android ignora o location.reload() feito durante a abertura, que é como o
        // carregador volta de uma versão quebrada (tela preta). Endereço de fora do pacote não abre.
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !"file".equals(request.getUrl().getScheme());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("Nyx", m.messageLevel() + " " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        web.loadUrl("file:///android_asset/www/index.html");
        web.requestFocus();
    }

    private final class Shell {
        /** Trailer: app do YouTube do Fire TV; sem ele, quem souber abrir o link. */
        @JavascriptInterface
        public boolean youtube(String id) {
            Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=" + Uri.encode(id)));
            try {
                startActivity(new Intent(view).setPackage("com.amazon.firetv.youtube"));
                return true;
            } catch (ActivityNotFoundException e) {
                try {
                    startActivity(view);
                    return true;
                } catch (ActivityNotFoundException none) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::finish);
        }
    }

    /** Evento do player para o JS (android/shim/android.js). */
    private void emit(String call) {
        web.evaluateJavascript("window.__nyx&&window.__nyx." + call, null);
    }

    void keepScreenOn(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    /** Teclas que a WebView não entrega ao JS: viram os códigos do controle Samsung (src/app/keys.ts). */
    private static int samsungCode(int key) {
        switch (key) {
            case KeyEvent.KEYCODE_BACK: return 10009;
            case KeyEvent.KEYCODE_MENU: return 93; // ☰: ações da tela / opções do player
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return 10252;
            case KeyEvent.KEYCODE_MEDIA_PLAY: return 415;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return 19;
            case KeyEvent.KEYCODE_MEDIA_STOP: return 413;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return 417;
            case KeyEvent.KEYCODE_MEDIA_REWIND: return 412;
            case KeyEvent.KEYCODE_CHANNEL_UP: return 427;
            case KeyEvent.KEYCODE_CHANNEL_DOWN: return 428;
            default: return 0;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = samsungCode(e.getKeyCode());
        if (code == 0) return super.dispatchKeyEvent(e);
        String type = e.getAction() == KeyEvent.ACTION_DOWN ? "keydown" : "keyup";
        emit("key('" + type + "'," + code + "," + (e.getRepeatCount() > 0) + ")");
        return true;
    }

    /** Sem barras do sistema: o layout ocupa a tela toda. */
    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }

    @Override
    protected void onStart() {
        super.onStart();
        web.onResume();
    }

    @Override
    protected void onStop() {
        // em segundo plano: libera a conexão da conta (o app web também para o vídeo ao ficar oculto)
        web.onPause();
        player.release();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        player.release();
        web.destroy();
        super.onDestroy();
    }
}
