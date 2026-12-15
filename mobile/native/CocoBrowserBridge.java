package com.coco.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import android.util.Log;

public final class CocoBrowserBridge {
    private final Activity activity;
    private static final String TAG = "CocoBrowser";
    private static final String ALLOWED_HOST = "coco-ai-13cb.onbelmo.uk";

    public CocoBrowserBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void openExternal(String rawUrl) {
        Log.d(TAG, "openExternal called: " + rawUrl);

        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                Uri uri = Uri.parse(rawUrl);

                if (!"https".equals(uri.getScheme()) ||
                    !ALLOWED_HOST.equals(uri.getHost())) {
                    Toast.makeText(activity, "آدرس ورود معتبر نیست", Toast.LENGTH_LONG).show();
                    Log.e(TAG, "Rejected URL: " + rawUrl);
                    return;
                }

                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.setPackage("com.android.chrome");

                try {
                    activity.startActivity(intent);
                    Toast.makeText(activity, "درخواست بازکردن Chrome ارسال شد", Toast.LENGTH_LONG).show();
                } catch (Exception first) {
                    Log.e(TAG, "Chrome launch failed", first);
                    intent.setPackage(null);
                    try {
                        activity.startActivity(intent);
                    } catch (Exception second) {
                        Log.e(TAG, "Browser fallback failed", second);
                        Toast.makeText(activity, "بازکردن مرورگر ناموفق بود", Toast.LENGTH_LONG).show();
                    }
                }
            } catch (Exception e) {
                Log.e(TAG, "Bridge error", e);
                Toast.makeText(activity, "خطای پل اندروید", Toast.LENGTH_LONG).show();
            }
        });
    }
}
