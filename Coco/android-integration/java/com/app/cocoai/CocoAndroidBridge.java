package com.app.cocoai;

import android.webkit.WebView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.Collections;

/**
 * Install only for the exact trusted HTTPS origin.
 * WebMessageListener receives messages only from the allowed origin and this
 * implementation ignores subframes.
 */
public final class CocoAndroidBridge {
    private CocoAndroidBridge() {}

    public static void install(WebView webView, String trustedOrigin) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            throw new IllegalStateException("AndroidX WebKit WEB_MESSAGE_LISTENER is not supported");
        }
        WebViewCompat.addWebMessageListener(
            webView,
            "CocoAndroid",
            Collections.singleton(trustedOrigin),
            (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                if (!isMainFrame || message == null) return;
                String command = message.getData();
                if ("syncPushToken".equals(command)) {
                    FirebaseMessaging.getInstance().getToken()
                        .addOnSuccessListener(token -> runJs(webView,
                            "window.cocoRegisterFcmToken && window.cocoRegisterFcmToken("
                                + JSONObject.quote(token) + ");"));
                } else if ("disablePushToken".equals(command)) {
                    FirebaseMessaging.getInstance().getToken()
                        .addOnSuccessListener(token -> runJs(webView,
                            "window.cocoDisableFcmToken && window.cocoDisableFcmToken("
                                + JSONObject.quote(token) + ");"));
                } else if ("unregisterPushToken".equals(command)) {
                    FirebaseMessaging.getInstance().getToken()
                        .addOnSuccessListener(token -> runJs(webView,
                            "window.cocoRemoveFcmToken && window.cocoRemoveFcmToken("
                                + JSONObject.quote(token) + ");"))
                        .addOnFailureListener(error -> runJs(webView,
                            "window.cocoFinishLogout && window.cocoFinishLogout();"));
                }
                replyProxy.postMessage("ok");
            }
        );
    }

    private static void runJs(WebView webView, String script) {
        webView.post(() -> webView.evaluateJavascript(script, null));
    }
}
