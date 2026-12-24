package com.taskmanager.phone;
import android.content.*;
/** Alarms are lost on restart, so set them again. */
public class Boot extends BroadcastReceiver { @Override public void onReceive(Context c, Intent i) { Core.fire(c); } }
