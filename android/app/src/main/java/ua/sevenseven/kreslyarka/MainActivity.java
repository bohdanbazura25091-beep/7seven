package ua.sevenseven.kreslyarka;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;

/** 7Seven Креслярка: вікно, що відкриває сайт креслярки. Оновлюється разом із сайтом, без інтернету працює з кешу. */
public class MainActivity extends Activity {
    static final String SITE = "https://bohdanbazura25091-beep.github.io/7seven/";
    static final String HOST = "bohdanbazura25091-beep.github.io";
    static final int REQ_FILE = 1, REQ_PERM = 2;

    WebView web;
    ValueCallback<Uri[]> fileCb;
    Uri cameraUri;
    PermissionRequest pendingPerm;

    // Додає в сторінку «Поділитися», збереження файлів і друк через Android.
    static final String BRIDGE_JS = "(function(){if(window.__a7)return;window.__a7=1;var A=window.Android7;if(!A)return;"
        + "function b64(b){return new Promise(function(r,j){var f=new FileReader();f.onload=function(){r(String(f.result).split(',')[1]||'')};f.onerror=j;f.readAsDataURL(b)})}"
        + "function def(o,k,v){try{Object.defineProperty(o,k,{value:v,configurable:true,writable:true})}catch(e){o[k]=v}}"
        + "def(navigator,'canShare',function(d){return !!d});"
        + "def(navigator,'share',async function(d){d=d||{};if(d.files&&d.files.length){var f=d.files[0];A.shareFile(await b64(f),f.name||'file',f.type||'application/octet-stream',d.title||'');return}"
        + "A.shareText(d.title||'',[d.text,d.url].filter(Boolean).join('\\n'))});"
        + "def(window,'print',function(){A.print(document.title||'7Seven')});"
        + "document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[download]');if(!a)return;var h=a.href||'';"
        + "if(h.indexOf('blob:')!==0&&h.indexOf('data:')!==0)return;e.preventDefault();e.stopPropagation();"
        + "fetch(h).then(function(r){return r.blob()}).then(function(bl){return b64(bl).then(function(s){A.saveFile(s,a.download||'file',bl.type||'application/octet-stream')})})},true);"
        + "})();";

    static final String OFFLINE_HTML = "<!DOCTYPE html><html lang='uk'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
        + "<style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:16px sans-serif;text-align:center;padding:20px;box-sizing:border-box}"
        + "button{margin-top:18px;padding:12px 26px;border:0;border-radius:10px;background:#fff;color:#000;font-size:16px}</style></head>"
        + "<body><div><h2>Немає інтернету</h2><p>Перший запуск потребує інтернету.<br>Далі креслярка працює й без нього.</p>"
        + "<button onclick=\"location.href='" + SITE + "'\">Спробувати ще</button></div></body></html>";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportZoom(false);

        web.addJavascriptInterface(new Bridge(), "Android7");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, BRIDGE_JS, Collections.singleton("https://" + HOST));
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
                openExternal(u);
                return true;
            }
            @Override
            public void onPageStarted(WebView v, String url, Bitmap f) { v.evaluateJavascript(BRIDGE_JS, null); }
            @Override
            public void onPageFinished(WebView v, String url) {
                // Програма вже встановлена — кнопка «Встановити» з сайту не потрібна.
                v.evaluateJavascript(BRIDGE_JS + ";(function(){var st=document.createElement('style');st.textContent='#inst{display:none!important}';document.head&&document.head.append(st)})()", null);
            }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null, OFFLINE_HTML, "text/html", "utf-8", null);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent pick = p.createIntent();
                if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                ArrayList<Intent> extra = new ArrayList<>();
                cameraUri = null;
                boolean images = false;
                for (String t : p.getAcceptTypes()) if (t == null || t.isEmpty() || t.startsWith("image")) images = true;
                if (images && hasPerm(Manifest.permission.CAMERA)) {
                    try {
                        File dir = new File(getFilesDir(), "photos"); dir.mkdirs();
                        File f = new File(dir, "foto-" + System.currentTimeMillis() + ".jpg");
                        cameraUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                        cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        extra.add(cam);
                    } catch (Exception ignored) { cameraUri = null; }
                }
                Intent chooser = Intent.createChooser(pick, "Вибрати");
                if (!extra.isEmpty()) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toArray(new Intent[0]));
                try { startActivityForResult(chooser, REQ_FILE); }
                catch (ActivityNotFoundException e) { fileCb = null; return false; }
                return true;
            }
            @Override
            public void onPermissionRequest(PermissionRequest r) {
                if (!HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
                ArrayList<String> need = new ArrayList<>();
                for (String res : r.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && !hasPerm(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && !hasPerm(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
                }
                if (need.isEmpty()) { r.grant(r.getResources()); return; }
                pendingPerm = r;
                requestPermissions(need.toArray(new String[0]), REQ_PERM);
            }
        });

        if (!hasPerm(Manifest.permission.CAMERA)) requestPermissions(new String[]{Manifest.permission.CAMERA}, 0);

        if (b != null) web.restoreState(b); else web.loadUrl(SITE);
    }

    boolean hasPerm(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    void openExternal(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (Exception e) { toast("Немає програми, щоб відкрити це посилання"); }
    }

    void toast(String m) { runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show()); }

    static String safeName(String n) {
        n = n == null ? "" : n.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        return n.isEmpty() ? "file" : n;
    }

    class Bridge {
        @JavascriptInterface
        public void shareFile(String b64, String name, String mime, String title) {
            try {
                File dir = new File(getCacheDir(), "share"); dir.mkdirs();
                File f = new File(dir, safeName(name));
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                i.putExtra(Intent.EXTRA_STREAM, u);
                if (title != null && !title.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, title);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(i, "Поділитися"));
            } catch (Exception e) { toast("Не вдалося поділитися: " + e.getMessage()); }
        }

        @JavascriptInterface
        public void shareText(String title, String text) {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, text);
            if (title != null && !title.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, title);
            startActivity(Intent.createChooser(i, "Поділитися"));
        }

        @JavascriptInterface
        public void saveFile(String b64, String name, String mime) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                name = safeName(name);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(data); }
                } else {
                    if (!hasPerm(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
                        requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 0);
                        toast("Дозвольте доступ до файлів і натисніть ще раз");
                        return;
                    }
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS); dir.mkdirs();
                    try (FileOutputStream o = new FileOutputStream(new File(dir, name))) { o.write(data); }
                }
                toast("Збережено в «Завантаження»: " + name);
            } catch (Exception e) { toast("Не вдалося зберегти: " + e.getMessage()); }
        }

        @JavascriptInterface
        public void print(String title) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                String t = safeName(title);
                pm.print(t, web.createPrintDocumentAdapter(t), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            });
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE && fileCb != null) {
            Uri[] out = null;
            if (res == RESULT_OK) {
                if (data != null && data.getClipData() != null) {
                    int n = data.getClipData().getItemCount(); out = new Uri[n];
                    for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data != null && data.getData() != null) {
                    out = new Uri[]{data.getData()};
                } else if (cameraUri != null) {
                    out = new Uri[]{cameraUri};
                }
            }
            fileCb.onReceiveValue(out);
            fileCb = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        if (req == REQ_PERM && pendingPerm != null) {
            boolean ok = true;
            for (int r : res) if (r != PackageManager.PERMISSION_GRANTED) ok = false;
            if (ok) pendingPerm.grant(pendingPerm.getResources()); else pendingPerm.deny();
            pendingPerm = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
