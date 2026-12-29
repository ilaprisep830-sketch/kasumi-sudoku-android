package app.kasumi.sudoku;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.HapticFeedbackConstants;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** Offline-only host. All game data, fonts, sound and art ship in the APK. */
public final class MainActivity extends Activity {
    private WebView game;
    private FrameLayout frame;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        game = new WebView(this);
        frame.addView(game, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    android.graphics.Insets edges = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
        }
        setContentView(frame);
        palette("light", true);
        game.setBackgroundColor(Color.rgb(255,235,206));
        game.setVerticalScrollBarEnabled(false);
        game.setHorizontalScrollBarEnabled(false);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setBlockNetworkLoads(true);
        settings.setAllowContentAccess(false);
        // Special file:///android_asset/ URLs are available with file access disabled.
        settings.setAllowFileAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return true;
            }
        });
        game.addJavascriptInterface(new ThemeBridge(), "Kasumi");
        game.loadUrl("file:///android_asset/index.html");
    }

    private void palette(String theme, boolean home) {
        final Window w = getWindow();
        boolean snow = "winter".equals(theme), spring = "sakura".equals(theme);
        boolean dark = "dark".equals(theme) || snow;
        final int bottomColor = Color.parseColor(snow ? "#111E36" : spring ? "#FCF3F0"
            : dark ? "#10252D" : "#F8F6EF");
        final int topColor = home ? Color.parseColor(snow ? "#081742" : spring ? "#FEE8D4"
            : dark ? "#082431" : "#FFEBCD") : bottomColor;
        frame.setBackground(new android.graphics.drawable.GradientDrawable(
            android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
            new int[] {topColor, bottomColor}));
        w.setStatusBarColor(topColor);
        w.setNavigationBarColor(bottomColor);
        final int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        int old = w.getDecorView().getSystemUiVisibility();
        w.getDecorView().setSystemUiVisibility(dark ? old & ~light : old | light);
    }
    private final class ThemeBridge {
        @JavascriptInterface public void theme(final String theme, final boolean home) {
            runOnUiThread(new Runnable() {
                @Override public void run() { if (game != null) palette(theme,home); }
            });
        }
        @JavascriptInterface public void tap(final boolean mistake) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (game != null) game.performHapticFeedback(mistake ?
                        HapticFeedbackConstants.LONG_PRESS : HapticFeedbackConstants.KEYBOARD_TAP);
                }
            });
        }
        @JavascriptInterface public void challenge(final String code) {
            if (code == null || !code.matches("[KMSXZ][1-5][0-9]{3}(-3|-5|-10)?")) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (game == null || isFinishing()) return;
                    Intent intent = new Intent(Intent.ACTION_SEND);
                    intent.setType("text/plain");
                    intent.putExtra(Intent.EXTRA_TEXT, "Сыграем в Судоку Касуми? Открой «Режимы» → «Ввести код» и введи " +
                        code + ".\nhttps://github.com/ilaprisep830-sketch/kasumi-sudoku-android/releases/latest");
                    startActivity(Intent.createChooser(intent, "Поделиться задачей"));
                }
            });
        }
    }

    @Override public void onBackPressed() {
        game.evaluateJavascript("window.KasumiBack ? window.KasumiBack() : false",
            new ValueCallback<String>() {
                @Override public void onReceiveValue(String result) {
                    if (!"true".equals(result)) finish();
                }
            });
    }
    @Override protected void onPause() {
        game.evaluateJavascript("window.KasumiPause && window.KasumiPause()",null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }
    @Override protected void onDestroy() {
        frame.removeView(game);
        game.removeJavascriptInterface("Kasumi");
        game.destroy();
        game = null;
        super.onDestroy();
    }
}
