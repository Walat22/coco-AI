package com.app.cocoai;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/**
 * WebView file picker bridge for Android 5.0+.
 * Uses the system document picker. No broad storage permission is required.
 */
public final class CocoWebChromeClient extends WebChromeClient {
    public static final int FILE_CHOOSER_REQUEST = 9011;

    private final Activity activity;
    private ValueCallback<Uri[]> pendingCallback;

    public CocoWebChromeClient(Activity activity) {
        this.activity = activity;
    }

    @Override
    public boolean onShowFileChooser(
            WebView webView,
            ValueCallback<Uri[]> filePathCallback,
            FileChooserParams fileChooserParams) {

        if (pendingCallback != null) {
            pendingCallback.onReceiveValue(null);
            pendingCallback = null;
        }
        pendingCallback = filePathCallback;

        try {
            Intent intent = fileChooserParams.createIntent();
            if (fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivityForResult(intent, FILE_CHOOSER_REQUEST);
            return true;
        } catch (RuntimeException ex) {
            pendingCallback.onReceiveValue(null);
            pendingCallback = null;
            return false;
        }
    }

    /** Return true when this result belongs to the WebView file picker. */
    public boolean onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != FILE_CHOOSER_REQUEST) return false;

        Uri[] results = null;
        if (resultCode == Activity.RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int count = data.getClipData().getItemCount();
                results = new Uri[count];
                for (int i = 0; i < count; i++) {
                    results[i] = data.getClipData().getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                results = new Uri[] { data.getData() };
            }
        }

        if (pendingCallback != null) {
            pendingCallback.onReceiveValue(results);
            pendingCallback = null;
        }
        return true;
    }

    public void cancelPendingSelection() {
        if (pendingCallback != null) {
            pendingCallback.onReceiveValue(null);
            pendingCallback = null;
        }
    }
}
