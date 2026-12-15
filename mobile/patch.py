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
(d / 'MainActivity.java').write_text('''package com.coco.app;
import android.os.Build;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

@CapacitorPlugin(name = "CocoBrowser")
class CocoBrowserPlugin extends Plugin {
  @PluginMethod
  public void open(PluginCall call) {
    String url = call.getString("url");
    if (url == null || !url.startsWith("https://")) {
      call.reject("Invalid URL");
      return;
    }
    try {
      Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
      i.setPackage("com.android.chrome");
      getContext().startActivity(i);
      call.resolve();
    } catch (Exception e) {
      try {
        getContext().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        call.resolve();
      } catch (Exception ex) { call.reject("Browser unavailable", ex); }
    }
  }
}

public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle b) {
    registerPlugin(CocoAudio.class);
    registerPlugin(CocoBrowserPlugin.class);
    super.onCreate(b);
    ArrayList<String> need = new ArrayList<>();
    need.add("android.permission.RECORD_AUDIO");
    need.add("android.permission.CAMERA");
    if (Build.VERSION.SDK_INT >= 33) need.add("android.permission.POST_NOTIFICATIONS");
    if (Build.VERSION.SDK_INT >= 31) need.add("android.permission.BLUETOOTH_CONNECT");
    requestPermissions(need.toArray(new String[0]), 7);
  }
}
''')
