package cz.nahlas.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;

public class MainActivity extends Activity {
    // Doména vyhrazená Googlem pro soubory uvnitř aplikace. Mikrofon ve WebView vyžaduje https.
    private static final String ADRESA = "https://appassets.androidplatform.net/";
    private static final int MIKROFON = 1, OZNAMENI = 2;

    private WebView web;
    private PermissionRequest ceka;

    @Override
    protected void onCreate(Bundle stav) {
        super.onCreate(stav);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.pozadi));
        web.setKeepScreenOn(true); // zhasnutí displeje by ukončilo nahrávání
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(this, "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!r.getUrl().toString().startsWith(ADRESA)) return null;
                String soubor = r.getUrl().getLastPathSegment();
                if (soubor == null) soubor = "index.html";
                try {
                    return new WebResourceResponse(soubor.endsWith(".js") ? "text/javascript" : "text/html", "utf-8", getAssets().open(soubor));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(ADRESA)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                } catch (ActivityNotFoundException e) {
                    // telefon bez prohlížeče: odkaz se neotevře
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest r) {
                ceka = r;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) povolMikrofon(true);
                else requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MIKROFON);
            }
        });
        setContentView(web);
        web.loadUrl(ADRESA);
    }

    private void povolMikrofon(boolean ano) {
        if (ceka == null) return;
        if (ano) ceka.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else ceka.deny();
        ceka = null;
    }

    @Override
    public void onRequestPermissionsResult(int kod, String[] prava, int[] vysledky) {
        if (kod == MIKROFON) povolMikrofon(vysledky.length > 0 && vysledky[0] == PackageManager.PERMISSION_GRANTED);
    }

    /** Volá app.js. Čas je "HH:MM", prázdný text připomínku vypne. */
    @JavascriptInterface
    public void pripominka(String cas) {
        getSharedPreferences("nahlas", MODE_PRIVATE).edit().putString("cas", cas).apply();
        Pripominka.naplanuj(this);
        if (!cas.isEmpty() && Build.VERSION.SDK_INT >= 33) {
            runOnUiThread(() -> requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, OZNAMENI));
        }
    }

    /** Volá app.js. Otevře stránku v okně prohlížeče nad aplikací (Custom Tab), kde platí přihlášení z Chromu. */
    @JavascriptInterface
    public void rozhovor(String adresa) {
        Bundle okno = new Bundle();
        okno.putBinder("android.support.customtabs.extra.SESSION", null); // tenhle klíč dělá z odkazu Custom Tab
        Intent odkaz = new Intent(Intent.ACTION_VIEW, Uri.parse(adresa))
            .putExtras(okno)
            .putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", getColor(R.color.pozadi));
        runOnUiThread(() -> {
            try {
                // Přímo Chrome: aplikace Claude by si odkaz vzala k sobě a mikrofon stránky tam nefunguje.
                startActivity(new Intent(odkaz).setPackage("com.android.chrome"));
            } catch (ActivityNotFoundException bezChromu) {
                try {
                    startActivity(odkaz);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(this, "V telefonu není prohlížeč. Nainstaluj Chrome.", Toast.LENGTH_LONG).show();
                }
            }
        });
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
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
