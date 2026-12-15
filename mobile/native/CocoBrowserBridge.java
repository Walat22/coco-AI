package com.coco.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;

public final class CocoBrowserBridge {
  private final Activity activity;
  private static final String ALLOWED_HOST = "coco-ai-13cb.onbelmo.uk";

  public CocoBrowserBridge(Activity activity) {
    this.activity = activity;
  }

  @JavascriptInterface
  public void openExternal(String rawUrl) {
    try {
      Uri uri = Uri.parse(rawUrl);
      if (!"https".equals(uri.getScheme()) ||
          !ALLOWED_HOST.equals(uri.getHost())) return;

      new Handler(Looper.getMainLooper()).post(() -> {
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        intent.setPackage("com.android.chrome");
        try {
          activity.startActivity(intent);
        } catch (Exception e) {
          intent.setPackage(null);
          try { activity.startActivity(intent); } catch (Exception ignored) {}
        }
      });
    } catch (Exception ignored) {}
  }
}
