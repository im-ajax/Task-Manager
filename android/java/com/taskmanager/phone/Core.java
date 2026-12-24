package com.taskmanager.phone;
import android.app.*;
import android.content.*;
import android.os.Build;
import android.util.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;
/** Files, alarms and notifications. Calls newer than the API 23 build library go through reflection. */
final class Core {
  static final Object LOCK = new Object();
  static String read(Context c, String name, String def) { synchronized (LOCK) { try { return new String(new AtomicFile(new File(c.getFilesDir(), name)).readFully(), StandardCharsets.UTF_8); } catch (IOException e) { return def; } } }
  static boolean write(Context c, String name, String text) { synchronized (LOCK) { AtomicFile f = new AtomicFile(new File(c.getFilesDir(), name)); FileOutputStream o = null;
    try { o = f.startWrite(); o.write(text.getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); return true; } catch (IOException e) { Log.e("Tasks", "write", e); if (o != null) f.failWrite(o); return false; } } }
  static JSONArray events(Context c) { try { return new JSONArray(read(c, "events.json", "[]")); } catch (JSONException e) { return new JSONArray(); } }
  static void setEvents(Context c, JSONArray a) { write(c, "events.json", a.toString()); arm(c, a); }

  static PendingIntent alarmIntent(Context c) { return PendingIntent.getBroadcast(c, 1, new Intent(c, Alarm.class).setAction("tick"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
  static void arm(Context c, JSONArray a) {
    AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); PendingIntent p = alarmIntent(c);
    try { long n = Queue.next(a); if (n == 0) { m.cancel(p); return; }
      try { m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, n, p); } catch (SecurityException e) { m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, n, p); }
    } catch (JSONException e) { Log.e("Tasks", "arm", e); }
  }
  static void fire(Context c) { synchronized (LOCK) { List<JSONObject> due = new ArrayList<JSONObject>();
    try { JSONArray rest = Queue.takeDue(events(c), System.currentTimeMillis(), due); setEvents(c, rest);
      for (JSONObject e : due) { String[] t = Queue.text(e); if (t != null) show(c, e, t); }
    } catch (JSONException e) { Log.e("Tasks", "fire", e); } } }

  static NotificationManager nm(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
  static void channel(Context c, String id, String name, int importance) {
    try { Class<?> k = Class.forName("android.app.NotificationChannel"); Object ch = k.getConstructor(String.class, CharSequence.class, int.class).newInstance(id, name, importance);
      if (importance >= 4) k.getMethod("enableVibration", boolean.class).invoke(ch, true);
      NotificationManager.class.getMethod("createNotificationChannel", k).invoke(nm(c), ch); } catch (Exception e) { Log.e("Tasks", "channel", e); }
  }
  static void channels(Context c) { channel(c, "remind", "Task reminders", 4); channel(c, "daily", "Morning plan and evening check", 3); channel(c, "timer", "Focus timer", 2); }
  static Notification.Builder builder(Context c, String ch) {
    channels(c); Notification.Builder b;
    try { b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, ch); } catch (Exception e) { b = new Notification.Builder(c); }
    Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    return b.setSmallIcon(R.drawable.tick).setColor(0xffffd84a).setContentIntent(PendingIntent.getActivity(c, 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
  }
  static boolean enabled(Context c) { try { return (Boolean) NotificationManager.class.getMethod("areNotificationsEnabled").invoke(nm(c)); } catch (Exception e) { return true; } }
  static void show(Context c, JSONObject e, String[] t) {
    String k = e.optString("k"), tag = Queue.tag(e); boolean daily = k.equals("plan") || k.equals("check");
    Notification.Builder b = builder(c, daily ? "daily" : "remind").setContentTitle(t[0]).setContentText(t[1]).setStyle(new Notification.BigTextStyle().bigText(t[1])).setAutoCancel(true).setShowWhen(true).setWhen(e.optLong("at"));
    if (k.equals("task")) { b.addAction(action(c, "done", "Done", e, t)); b.addAction(action(c, "snooze", "Snooze 10 min", e, t)); }
    if (k.equals("focus")) nm(c).cancel("timer", 1);
    nm(c).notify(tag, 1, b.build());
  }
  static Notification.Action action(Context c, String what, String label, JSONObject e, String[] t) {
    Intent i = new Intent(c, Alarm.class).setAction(what).putExtra("id", e.optString("id")).putExtra("day", e.optString("day")).putExtra("r", e.optBoolean("r")).putExtra("t", t[0]).putExtra("b", t[1]).putExtra("tag", Queue.tag(e));
    return new Notification.Action.Builder(R.drawable.tick, label, PendingIntent.getBroadcast(c, (what + e.optString("id")).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build();
  }
  /** Done or Snooze pressed on a notification. The page may be closed, so it is noted down and the page applies it when it next runs. */
  static void act(Context c, Intent i) { synchronized (LOCK) { String what = i.getAction(), id = i.getStringExtra("id"), day = i.getStringExtra("day"); long now = System.currentTimeMillis(), until = now + 600000; boolean r = i.getBooleanExtra("r", false);
    nm(c).cancel(i.getStringExtra("tag"), 1);
    try { JSONArray p = new JSONArray(read(c, "pending.json", "[]")); p.put(new JSONObject().put("a", what).put("id", id).put("day", day).put("at", now).put("until", until)); write(c, "pending.json", p.toString());
      setEvents(c, what.equals("done") ? Queue.done(events(c), id, day, r) : Queue.snooze(events(c), id, day, r, i.getStringExtra("t"), "Snoozed reminder", until));
    } catch (JSONException e) { Log.e("Tasks", "act", e); }
    MainActivity a = MainActivity.live; if (a != null) a.js("window.drain&&drain()"); } }
  static String takePending(Context c) { synchronized (LOCK) { String s = read(c, "pending.json", "[]"); if (!s.equals("[]")) write(c, "pending.json", "[]"); return s; } }
  static void timer(Context c, String title, long end) {
    if (end <= System.currentTimeMillis()) { nm(c).cancel("timer", 1); return; }
    Notification.Builder b = builder(c, "timer").setContentTitle(title).setContentText("Focus timer is running").setOngoing(true).setShowWhen(true).setWhen(end).setUsesChronometer(true);
    try { Notification.Builder.class.getMethod("setChronometerCountDown", boolean.class).invoke(b, true); Notification.Builder.class.getMethod("setTimeoutAfter", long.class).invoke(b, end - System.currentTimeMillis()); } catch (Exception e) { Log.e("Tasks", "timer", e); }
    nm(c).notify("timer", 1, b.build());
  }
}
