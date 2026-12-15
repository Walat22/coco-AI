import re, shutil, pathlib
base = pathlib.Path('android/app/src/main')
man = base / 'AndroidManifest.xml'
perms = ['INTERNET','RECORD_AUDIO','CAMERA','MODIFY_AUDIO_SETTINGS','BLUETOOTH_CONNECT','POST_NOTIFICATIONS','VIBRATE']
s = man.read_text()
add = ''.join('<uses-permission android:name="android.permission.%s"/>\n    ' % p for p in perms if p not in s)
man.write_text(s.replace('<application', add + '<application', 1))
s = man.read_text()
deep = '''            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="coco" android:host="auth-complete" />
            </intent-filter>
'''
if 'android:scheme="coco"' not in s:
    s = s.replace('</activity>', deep + '        </activity>', 1)
    man.write_text(s)
d = base / 'java/com/coco/app'
d.mkdir(parents=True, exist_ok=True)
shutil.copy('native/CocoAudio.java', d / 'CocoAudio.java')
shutil.copy('native/CocoBrowserBridge.java', d / 'CocoBrowserBridge.java')
(d / 'MainActivity.java').write_text('''package com.coco.app;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle b) {
    registerPlugin(CocoAudio.class);
    super.onCreate(b);
    getBridge().getWebView().addJavascriptInterface(
      new CocoBrowserBridge(this), "CocoBrowser"
    );
    ArrayList<String> need = new ArrayList<>();
    need.add("android.permission.RECORD_AUDIO");
    need.add("android.permission.CAMERA");
    if (Build.VERSION.SDK_INT >= 33) need.add("android.permission.POST_NOTIFICATIONS");
    if (Build.VERSION.SDK_INT >= 31) need.add("android.permission.BLUETOOTH_CONNECT");
    requestPermissions(need.toArray(new String[0]), 7);
  }
}
''')
