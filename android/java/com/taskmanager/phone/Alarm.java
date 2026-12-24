package com.taskmanager.phone;
import android.content.*;
public class Alarm extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) { if ("done".equals(i.getAction()) || "snooze".equals(i.getAction())) Core.act(c, i); else Core.fire(c); }
}
