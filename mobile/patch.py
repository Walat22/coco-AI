import re, shutil, pathlib
base = pathlib.Path('android/app/src/main')
man = base / 'AndroidManifest.xml'
perms = ['INTERNET','RECORD_AUDIO','CAMERA','MODIFY_AUDIO_SETTINGS','BLUETOOTH_CONNECT','POST_NOTIFICATIONS','VIBRATE']
s = man.read_text()
add = ''.join('<uses-permission android:name="android.permission.%s"/>\n    ' % p for p in perms if p not in s)
s = s.replace('<application', add + '<application', 1)
flt = '<intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="coco"/></intent-filter>'
man.write_text(s.replace('</activity>', flt + '</activity>', 1))
d = base / 'java/com/coco/app'
d.mkdir(parents=True, exist_ok=True)
shutil.copy('native/CocoAudio.java', d / 'CocoAudio.java')
(d / 'MainActivity.java').write_text('''package com.coco.app;

import android.os.Build;
import android.os.Bundle;
import android.content.Intent;
import java.util.ArrayList;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginHandle;

import ee.forgr.capacitor.social.login.GoogleProvider;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;
import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;

public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {

  @Override
  public void onCreate(Bundle b) {
    registerPlugin(CocoAudio.class);
    super.onCreate(b);

    ArrayList<String> need = new ArrayList<>();
    need.add("android.permission.RECORD_AUDIO");
    need.add("android.permission.CAMERA");
    if (Build.VERSION.SDK_INT >= 33) need.add("android.permission.POST_NOTIFICATIONS");
    if (Build.VERSION.SDK_INT >= 31) need.add("android.permission.BLUETOOTH_CONNECT");
    requestPermissions(need.toArray(new String[0]), 7);
  }

  @Override
  public void onActivityResult(int requestCode, int resultCode, Intent data) {
    super.onActivityResult(requestCode, resultCode, data);

    if (requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN
        && requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX) {
      PluginHandle handle = getBridge().getPlugin("SocialLogin");
      if (handle == null) return;

      Plugin plugin = handle.getInstance();
      if (plugin instanceof SocialLoginPlugin) {
        ((SocialLoginPlugin) plugin).handleGoogleLoginIntent(requestCode, data);
      }
    }
  }

  @Override
  public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {}
}
''')


# Configure secure PKCS12 release signing for GitHub Actions.
gradle = pathlib.Path("android/app/build.gradle")
g = gradle.read_text()
start = re.search(r"android\s*\{", g)
if not start:
    raise SystemExit("ERROR: android block not found in build.gradle")

depth = 1
i = start.end()
while i < len(g) and depth:
    if g[i] == "{":
        depth += 1
    elif g[i] == "}":
        depth -= 1
    i += 1
if depth:
    raise SystemExit("ERROR: unmatched android block")

block = g[start.end():i-1]
signing = """
    signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            storeType "PKCS12"
        }
    }
"""
if "signingConfigs" not in block:
    g = g[:start.end()] + signing + g[start.end():]
    start = re.search(r"android\s*\{", g)
    depth = 1
    i = start.end()
    while i < len(g) and depth:
        if g[i] == "{": depth += 1
        elif g[i] == "}": depth -= 1
        i += 1
    block = g[start.end():i-1]

bt = re.search(r"buildTypes\s*\{", block)
if bt:
    rel = re.search(r"release\s*\{", block[bt.end():])
    if rel:
        pos = start.end() + bt.end() + rel.end()
        g = g[:pos] + "\n            signingConfig signingConfigs.release" + g[pos:]
    else:
        pos = start.end() + len(block)
        g = g[:pos] + """
    buildTypes {
        release { signingConfig signingConfigs.release }
    }
""" + g[pos:]
else:
    pos = start.end() + len(block)
    g = g[:pos] + """
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
    }
""" + g[pos:]

gradle.write_text(g)
