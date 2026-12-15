package com.coco.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "CocoAudio")
public class CocoAudio extends Plugin {
  private Ringtone rt;

  private AudioManager am() { return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE); }

  private boolean hasBt(AudioManager a) {
    if (Build.VERSION.SDK_INT >= 31) {
      for (AudioDeviceInfo d : a.getAvailableCommunicationDevices())
        if (d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || d.getType() == AudioDeviceInfo.TYPE_BLE_HEADSET) return true;
      return false;
    }
    return a.isBluetoothScoAvailableOffCall() && a.isBluetoothA2dpOn();
  }

  private void route(boolean speaker) {
    AudioManager a = am();
    a.setMode(AudioManager.MODE_IN_COMMUNICATION);
    a.setSpeakerphoneOn(speaker);
    if (Build.VERSION.SDK_INT >= 31) {
      int want = speaker ? AudioDeviceInfo.TYPE_BUILTIN_SPEAKER : AudioDeviceInfo.TYPE_BUILTIN_EARPIECE;
      for (AudioDeviceInfo d : a.getAvailableCommunicationDevices())
        if (d.getType() == want) { a.setCommunicationDevice(d); break; }
    }
  }

  private void bluetooth() {
    AudioManager a = am();
    a.setMode(AudioManager.MODE_IN_COMMUNICATION);
    if (Build.VERSION.SDK_INT >= 31) {
      for (AudioDeviceInfo d : a.getAvailableCommunicationDevices())
        if (d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || d.getType() == AudioDeviceInfo.TYPE_BLE_HEADSET) { a.setCommunicationDevice(d); return; }
    } else { a.startBluetoothSco(); a.setBluetoothScoOn(true); }
  }

  @PluginMethod public void speaker(PluginCall c) { route(c.getBoolean("on", false)); c.resolve(); }
  @PluginMethod public void bluetooth(PluginCall c) { bluetooth(); c.resolve(); }
  @PluginMethod public void auto(PluginCall c) { if (hasBt(am())) bluetooth(); else route(false); c.resolve(); }

  @PluginMethod public void end(PluginCall c) {
    AudioManager a = am();
    if (Build.VERSION.SDK_INT >= 31) a.clearCommunicationDevice();
    a.setSpeakerphoneOn(false);
    try { a.stopBluetoothSco(); a.setBluetoothScoOn(false); } catch (Exception ignored) {}
    a.setMode(AudioManager.MODE_NORMAL);
    c.resolve();
  }

  @PluginMethod public void ring(PluginCall c) {
    final boolean on = c.getBoolean("on", false);
    getActivity().runOnUiThread(() -> {
      if (rt != null) { rt.stop(); rt = null; }
      if (on) {
        rt = RingtoneManager.getRingtone(getContext(), RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));
        if (Build.VERSION.SDK_INT >= 28) rt.setLooping(true);
        rt.play();
      }
    });
    c.resolve();
  }

  @PluginMethod public void notify(PluginCall c) {
    NotificationManager m = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
    Notification.Builder n;
    if (Build.VERSION.SDK_INT >= 26) {
      m.createNotificationChannel(new NotificationChannel("coco", "Coco", NotificationManager.IMPORTANCE_HIGH));
      n = new Notification.Builder(getContext(), "coco");
    } else n = new Notification.Builder(getContext());
    m.notify(1, n.setSmallIcon(android.R.drawable.ic_dialog_email).setContentTitle(c.getString("title", "Coco")).setContentText(c.getString("text", "")).setAutoCancel(true).build());
    c.resolve();
  }
}
