package com.app.cocoai;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.*;
import android.webkit.*;

public class MainActivity extends Activity {
  private static final String HOST = "coco-ai-13cb.onbelmo.uk";
  private WebView web;
  private ValueCallback<Uri[]> fileCb;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new WebView(this);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    CookieManager.getInstance().setAcceptCookie(true);
    web.addJavascriptInterface(new Bridge(), "CocoCall");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) {}
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (fileCb != null) fileCb.onReceiveValue(null);
        fileCb = cb;
        try { startActivityForResult(p.createIntent(), 9); }
        catch (Exception e) { fileCb = null; return false; }
        return true;
      }
      @Override public android.graphics.Bitmap getDefaultVideoPoster() {
        return android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888);
      }
      @Override public void onPermissionRequest(final PermissionRequest r) {
        runOnUiThread(() -> {
          if (HOST.equals(r.getOrigin().getHost())) r.grant(r.getResources()); else r.deny();
        });
      }
    });
    if (Build.VERSION.SDK_INT >= 23) {
      java.util.List<String> need = new java.util.ArrayList<>();
      need.add(Manifest.permission.RECORD_AUDIO);
      need.add(Manifest.permission.CAMERA);
      if (Build.VERSION.SDK_INT >= 33) need.add("android.permission.POST_NOTIFICATIONS");
      if (Build.VERSION.SDK_INT >= 31) need.add("android.permission.BLUETOOTH_CONNECT");
      requestPermissions(need.toArray(new String[0]), 7);
    }
    web.loadUrl("https://" + HOST);
  }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    if (req == 9 && fileCb != null) {
      fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
      fileCb = null;
    } else super.onActivityResult(req, res, data);
  }

  @Override public void onBackPressed() {
    if (web.canGoBack()) web.goBack(); else super.onBackPressed();
  }

  private class Bridge {
    @JavascriptInterface public void speaker(boolean on) {
      AudioManager a = (AudioManager) getSystemService(AUDIO_SERVICE);
      a.setMode(AudioManager.MODE_IN_COMMUNICATION);
      a.setSpeakerphoneOn(on);
      if (Build.VERSION.SDK_INT >= 31) {
        int want = on ? android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER : android.media.AudioDeviceInfo.TYPE_BUILTIN_EARPIECE;
        for (android.media.AudioDeviceInfo d : a.getAvailableCommunicationDevices())
          if (d.getType() == want) { a.setCommunicationDevice(d); break; }
      }
    }
    @JavascriptInterface public void bluetooth() {
      AudioManager a = (AudioManager) getSystemService(AUDIO_SERVICE);
      a.setMode(AudioManager.MODE_IN_COMMUNICATION);
      if (Build.VERSION.SDK_INT >= 31) {
        for (android.media.AudioDeviceInfo d : a.getAvailableCommunicationDevices())
          if (d.getType() == android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO || d.getType() == android.media.AudioDeviceInfo.TYPE_BLE_HEADSET) { a.setCommunicationDevice(d); return; }
      } else { a.startBluetoothSco(); a.setBluetoothScoOn(true); }
    }
    @JavascriptInterface public void auto() {
      AudioManager a = (AudioManager) getSystemService(AUDIO_SERVICE);
      boolean bt = false;
      if (Build.VERSION.SDK_INT >= 31) {
        for (android.media.AudioDeviceInfo d : a.getAvailableCommunicationDevices())
          if (d.getType() == android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO || d.getType() == android.media.AudioDeviceInfo.TYPE_BLE_HEADSET) bt = true;
      } else bt = a.isBluetoothScoAvailableOffCall() && a.isBluetoothA2dpOn();
      if (bt) bluetooth(); else speaker(false);
    }
    private android.media.Ringtone rt;
    @JavascriptInterface public void ring(boolean on) {
      runOnUiThread(() -> {
        if (rt != null) { rt.stop(); rt = null; }
        if (!on) return;
        rt = android.media.RingtoneManager.getRingtone(MainActivity.this, android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE));
        if (Build.VERSION.SDK_INT >= 28) rt.setLooping(true);
        rt.play();
      });
    }
    @JavascriptInterface public void end() {
      AudioManager a = (AudioManager) getSystemService(AUDIO_SERVICE);
      if (Build.VERSION.SDK_INT >= 31) a.clearCommunicationDevice();
      a.setSpeakerphoneOn(false);
      try { a.stopBluetoothSco(); a.setBluetoothScoOn(false); } catch (Exception ignored) {}
      a.setMode(AudioManager.MODE_NORMAL);
    }
    @JavascriptInterface public void notify(String title, String text) {
      NotificationManager m = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
      Notification.Builder n;
      if (Build.VERSION.SDK_INT >= 26) {
        m.createNotificationChannel(new NotificationChannel("coco", "Coco", NotificationManager.IMPORTANCE_HIGH));
        n = new Notification.Builder(MainActivity.this, "coco");
      } else n = new Notification.Builder(MainActivity.this);
      m.notify(1, n.setSmallIcon(android.R.drawable.ic_dialog_email).setContentTitle(title).setContentText(text).setAutoCancel(true).build());
    }
  }
}
