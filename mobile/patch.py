import re, shutil, pathlib
base = pathlib.Path('android/app/src/main')
man = base / 'AndroidManifest.xml'
perms = ['INTERNET','RECORD_AUDIO','CAMERA','MODIFY_AUDIO_SETTINGS','BLUETOOTH_CONNECT','POST_NOTIFICATIONS','VIBRATE']
s = man.read_text()
add = ''.join('<uses-permission android:name="android.permission.%s"/>\n    ' % p for p in perms if p not in s)
man.write_text(s.replace('<application', add + '<application', 1))
d = base / 'java/com/coco/app'
d.mkdir(parents=True, exist_ok=True)
shutil.copy('native/CocoAudio.java', d / 'CocoAudio.java')
(d / 'MainActivity.java').write_text('''package com.coco.app;

import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle b) {
    registerPlugin(CocoAudio.class);
    registerPlugin(SocialLoginPlugin.class);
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
