package com.taskmanager.phone;
import java.util.*;
import org.json.*;
/** The list of coming reminders. Pure logic, so it can be tested off a phone.
 *  Task event: {at,k:"task",id,day,r,t,b}. Daily event: {at,k:"plan"|"check",day,carry,items:[{id,t,c}]}. Focus event: {at,k:"focus",t,b}. */
final class Queue {
  static final long OLD = 12 * 3600000L;
  static String tag(JSONObject e) { return e.optString("k") + ":" + e.optString("id"); }
  /** Takes what is due out of the list. Only the newest event of each task is returned. */
  static JSONArray takeDue(JSONArray all, long now, List<JSONObject> due) throws JSONException {
    JSONArray rest = new JSONArray(); Map<String, JSONObject> m = new LinkedHashMap<String, JSONObject>();
    for (int i = 0; i < all.length(); i++) { JSONObject e = all.getJSONObject(i); long at = e.getLong("at");
      if (at > now) rest.put(e); else if (now - at < OLD) { m.remove(tag(e)); m.put(tag(e), e); } }
    due.addAll(m.values()); return rest;
  }
  static long next(JSONArray all) throws JSONException { long n = 0; for (int i = 0; i < all.length(); i++) { long at = all.getJSONObject(i).getLong("at"); if (n == 0 || at < n) n = at; } return n; }
  /** A finished task: drops its events (for a repeating task only that day's) and its name in the daily lists. */
  static JSONArray done(JSONArray all, String id, String day, boolean repeats) throws JSONException {
    JSONArray out = new JSONArray();
    for (int i = 0; i < all.length(); i++) { JSONObject e = all.getJSONObject(i); boolean hit = !repeats || e.optString("day").equals(day);
      if (id.equals(e.optString("id")) && (hit || !e.optBoolean("r"))) continue; // a missed weekly task is planned as a one-off copy: drop that too
      JSONArray items = e.optJSONArray("items");
      if (items != null) { JSONArray keep = new JSONArray(); for (int j = 0; j < items.length(); j++) if (!id.equals(items.getJSONObject(j).optString("id")) || !(hit || items.getJSONObject(j).optBoolean("c"))) keep.put(items.get(j)); e.put("items", keep); }
      out.put(e); }
    return out;
  }
  static JSONArray snooze(JSONArray all, String id, String day, boolean repeats, String title, String text, long until) throws JSONException {
    JSONArray out = new JSONArray();
    for (int i = 0; i < all.length(); i++) { JSONObject e = all.getJSONObject(i); if (id.equals(e.optString("id")) && e.optString("day").equals(day)) continue; out.put(e); }
    return out.put(new JSONObject().put("at", until).put("k", "task").put("id", id).put("day", day).put("r", repeats).put("t", title).put("b", text));
  }
  /** Title and text of the notification, or null when there is nothing left to say. */
  static String[] text(JSONObject e) throws JSONException {
    JSONArray items = e.optJSONArray("items"); if (items == null) return new String[] {e.optString("t"), e.optString("b")};
    int n = items.length(), moved = 0; if (n == 0) return null; StringBuilder s = new StringBuilder();
    for (int i = 0; i < n; i++) { JSONObject x = items.getJSONObject(i); if (x.optBoolean("c")) moved++; if (i < 5) s.append(i > 0 ? ", " : "").append(x.optString("t")); }
    if (n > 5) s.append(" and ").append(n - 5).append(" more"); s.append('.'); String c = n + (n == 1 ? " task" : " tasks");
    if (e.optString("k").equals("check")) { if (e.optBoolean("carry")) s.append(" Anything unfinished moves to tomorrow."); return new String[] {c + " left today", s.toString()}; }
    return new String[] {c + " today" + (moved > 0 ? ", " + moved + " carried over" : ""), s.toString()};
  }
}
