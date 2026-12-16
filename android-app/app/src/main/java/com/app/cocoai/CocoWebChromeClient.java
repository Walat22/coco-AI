package com.app.cocoai;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;

public final class CocoWebChromeClient extends WebChromeClient {
    public static final int FILE_CHOOSER_REQUEST = 9011;
    public static final int MEDIA_PERMISSION_REQUEST = 6201;

    private static final String HOST = "coco-ai-13cb.onbelmo.uk";

    private final Activity activity;
    private ValueCallback<Uri[]> pendingCallback;
    private PermissionRequest pendingPermissionRequest;

    public CocoWebChromeClient(Activity activity) {
        this.activity = activity;
    }

    @Override
    public boolean onShowFileChooser(WebView webView,
            ValueCallback<Uri[]> callback, FileChooserParams params) {
        cancelPendingSelection();
        pendingCallback = callback;
        try {
            Intent intent = params.createIntent();
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivityForResult(intent, FILE_CHOOSER_REQUEST);
            return true;
        } catch (RuntimeException e) {
            cancelPendingSelection();
            return false;
        }
    }

    @Override
    public void onPermissionRequest(PermissionRequest request) {
        activity.runOnUiThread(() -> {
            Uri origin = request.getOrigin();
            if (!"https".equals(origin.getScheme()) || !HOST.equals(origin.getHost())) {
                request.deny();
                return;
            }

            if (pendingPermissionRequest != null) {
                pendingPermissionRequest.deny();
                pendingPermissionRequest = null;
            }

            String[] needed = new String[2];
            int count = 0;

            for (String resource : request.getResources()) {
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                    needed[0] = Manifest.permission.CAMERA;
                } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
                    needed[1] = Manifest.permission.RECORD_AUDIO;
                } else {
                    request.deny();
                    return;
                }
            }

            java.util.ArrayList<String> missing = new java.util.ArrayList<>();
            for (String permission : needed) {
                if (permission != null &&
                    activity.checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) {
                    missing.add(permission);
                }
            }

            if (missing.isEmpty()) {
                grantAllowedResources(request);
            } else {
                pendingPermissionRequest = request;
                ActivityCompat.requestPermissions(activity,
                    missing.toArray(new String[0]), MEDIA_PERMISSION_REQUEST);
            }
        });
    }

    private void grantAllowedResources(PermissionRequest request) {
        java.util.ArrayList<String> allowed = new java.util.ArrayList<>();
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource) &&
                activity.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                allowed.add(resource);
            }
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource) &&
                activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                allowed.add(resource);
            }
        }
        if (allowed.isEmpty()) request.deny();
        else request.grant(allowed.toArray(new String[0]));
    }

    public void onRequestPermissionsResult(int requestCode) {
        if (requestCode != MEDIA_PERMISSION_REQUEST || pendingPermissionRequest == null) return;
        PermissionRequest request = pendingPermissionRequest;
        pendingPermissionRequest = null;
        grantAllowedResources(request);
    }

    @Override
    public void onPermissionRequestCanceled(PermissionRequest request) {
        if (pendingPermissionRequest == request) pendingPermissionRequest = null;
    }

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
                results = new Uri[]{data.getData()};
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
