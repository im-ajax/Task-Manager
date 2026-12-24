package com.taskmanager.phone;
import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;
public class MainActivity extends Activity {
  static volatile MainActivity live;
  static final String HOME = "https://app.task/";
  WebView web; String csv; boolean full;
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); live = this; Core.channels(this);
    web = new WebView(this); web.setBackgroundColor(0xff101418); setContentView(web);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    web.addJavascriptInterface(new Bridge(), "And");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return file(r.getUrl()); }
      @SuppressWarnings("deprecation") @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return !u.startsWith(HOME); }
    });
    web.setWebChromeClient(new WebChromeClient());
    web.loadUrl(HOME + "index.html");
    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 1);
  }
  WebResourceResponse file(Uri u) {
    String p = u.getPath(); InputStream in = null;
    if ("app.task".equals(u.getHost()) && p != null && p.length() > 1) try { in = getAssets().open(p.substring(1)); } catch (IOException e) { in = null; }
    if (in == null) return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    String m = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".png") ? "image/png" : p.endsWith(".woff2") ? "font/woff2" : "text/plain";
    return new WebResourceResponse(m, m.startsWith("text") ? "utf-8" : null, in);
  }
  void js(final String code) { runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(code, null); } }); }
  @Override protected void onResume() { super.onResume(); web.onResume(); js("window.awakeAgain&&awakeAgain()"); }
  @Override protected void onPause() { super.onPause(); js("window.plan&&plan(1)"); }
  @Override protected void onDestroy() { if (live == this) live = null; WebView w = web; web = null; w.destroy(); super.onDestroy(); }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) { js("window.awakeAgain&&awakeAgain()"); }
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); js("window.awakeAgain&&awakeAgain()"); }
  @Override public void onBackPressed() { web.evaluateJavascript("window.goBack?goBack():false", new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); } }); }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) bars(dark); }
  boolean dark = true;
  void bars(boolean d) { dark = d; int bg = d ? 0xff101418 : 0xffffffff; Window w = getWindow(); w.setStatusBarColor(bg); w.setNavigationBarColor(bg);
    int f = d ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10; // 0x10: dark buttons on a light navigation bar
    if (full) f |= View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
    w.getDecorView().setSystemUiVisibility(f); }
  @Override protected void onActivityResult(int q, int r, Intent d) { if (q != 7) return; if (r != RESULT_OK || d == null || d.getData() == null || csv == null) { js("csvDone(null)"); return; }
    boolean ok = false; try { OutputStream o = getContentResolver().openOutputStream(d.getData()); try { o.write(csv.getBytes(StandardCharsets.UTF_8)); ok = true; } finally { o.close(); } } catch (Exception e) { android.util.Log.e("Tasks", "csv", e); }
    csv = null; js("csvDone(" + ok + ")"); }

  /** What the page can ask the phone to do. */
  public final class Bridge {
    final Context c = getApplicationContext();
    @JavascriptInterface public String read(String n) { return Core.read(c, name(n), ""); }
    @JavascriptInterface public boolean write(String n, String t) { return Core.write(c, name(n), t); }
    String name(String n) { if (!Arrays.asList("tasks", "history", "settings").contains(n)) throw new IllegalArgumentException(n); return n + ".json"; }
    @JavascriptInterface public void plan(String json) { try { synchronized (Core.LOCK) { Core.setEvents(c, new JSONArray(json)); } } catch (JSONException e) { android.util.Log.e("Tasks", "plan", e); } }
    @JavascriptInterface public String pending() { return Core.takePending(c); }
    @JavascriptInterface public void clear(String id) { Core.nm(c).cancel("task:" + id, 1); }
    @JavascriptInterface public boolean enabled() { return Core.enabled(c); }
    @JavascriptInterface public boolean test(String text) { if (!Core.enabled(c)) return false; Core.nm(c).notify("test", 1, Core.builder(c, "remind").setContentTitle("Task manager").setContentText(text).setAutoCancel(true).build()); return true; }
    @JavascriptInterface public void timer(String title, double end) { Core.timer(c, title, (long) end); }
    @JavascriptInterface public String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; } }
    @JavascriptInterface public boolean dark() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }
    @JavascriptInterface public void bars(final boolean d) { runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.bars(d); } }); }
    @JavascriptInterface public void full(final boolean on) { runOnUiThread(new Runnable() { @Override public void run() { if (full == on) return; full = on; MainActivity.this.bars(dark); } }); }
    @JavascriptInterface public void awake(final boolean on) { runOnUiThread(new Runnable() { @Override public void run() { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); } }); }
    @JavascriptInterface public void csv(final String t) { runOnUiThread(new Runnable() { @Override public void run() { csv = t; try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv").putExtra(Intent.EXTRA_TITLE, "Task records.csv"), 7); } catch (ActivityNotFoundException e) { js("csvDone(false)"); } } }); }
    @JavascriptInterface public void open(final String what) { runOnUiThread(new Runnable() { @Override public void run() {
      Intent i = what.equals("battery") ? new Intent("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS") : new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
      try { startActivity(i); } catch (ActivityNotFoundException e) { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } } }); }
  }
}
