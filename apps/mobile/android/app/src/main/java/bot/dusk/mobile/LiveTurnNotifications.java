package bot.dusk.mobile;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Persistent live turn notifications on Android: promoted Live Updates on Android 16+ (ProgressStyle /
 * setRequestPromotedOngoing) with a silent ongoing notification fallback on Android 12-15.
 */
public final class LiveTurnNotifications {

    public static final String LIVE_ACTION = "bot.dusk.mobile.LIVE_TURN_ACTION";
    public static final String EXTRA_ACTION_ID = "dusk.live.actionId";
    public static final String EXTRA_DATA = "dusk.live.data";
    static final String ACTION_APPROVE = "dusk.approve";
    static final String ACTION_ANSWER = "dusk.answer";
    static final int NOTIFICATION_ID = 7201;
    static final long DISMISS_AFTER_MS = 20_000L;
    private static final String PREFS = "dusk_live_turns";
    private static final String TURN_LINE_SALT = "dusk-turn-line-v1";

    static final class Attributes {
        final String botId;
        final String botName;
        final String threadId;
        final String groupId;
        final String color;
        final String body;
        final long startedAt;

        Attributes(String botId, String botName, String threadId, String groupId, String color, String body, long startedAt) {
            this.botId = botId == null ? "" : botId;
            this.botName = botName == null ? "" : botName;
            this.threadId = threadId == null ? "" : threadId;
            this.groupId = groupId == null ? "" : groupId;
            this.color = color == null ? "" : color;
            this.body = body == null ? "" : body;
            this.startedAt = startedAt;
        }

        JSONObject toJson() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("botId", botId);
                obj.put("botName", botName);
                obj.put("threadId", threadId);
                if (!groupId.isEmpty()) obj.put("groupId", groupId);
                if (!color.isEmpty()) obj.put("color", color);
                if (!body.isEmpty()) obj.put("body", body);
                obj.put("startedAt", startedAt);
            } catch (JSONException ignored) {}
            return obj;
        }

        static Attributes fromJson(JSONObject obj) {
            if (obj == null) return null;
            String threadId = obj.optString("threadId", "");
            String botId = obj.optString("botId", "");
            if (threadId.isEmpty() || botId.isEmpty()) return null;
            return new Attributes(
                botId,
                obj.optString("botName", ""),
                threadId,
                obj.optString("groupId", ""),
                obj.optString("color", ""),
                obj.optString("body", ""),
                obj.optLong("startedAt", System.currentTimeMillis() / 1000L)
            );
        }
    }

    static final class State {
        final String phase;
        final String step;
        final int steps;
        final long startedAt;
        final String askKind;
        final String requestId;
        final String sealed;
        final String line;

        State(String phase, String step, int steps, long startedAt, String askKind, String requestId, String sealed, String line) {
            this.phase = phase == null || phase.isEmpty() ? "working" : phase;
            this.step = step == null ? "" : step;
            this.steps = Math.max(0, steps);
            this.startedAt = startedAt;
            this.askKind = askKind == null ? "" : askKind;
            this.requestId = requestId == null ? "" : requestId;
            this.sealed = sealed == null ? "" : sealed;
            this.line = line == null ? "" : line;
        }

        boolean isEnded() {
            return "done".equals(phase) || "stopped".equals(phase);
        }

        static State fromJson(JSONObject obj) {
            if (obj == null) return null;
            JSONObject ask = obj.optJSONObject("ask");
            return new State(
                obj.optString("phase", "working"),
                obj.optString("step", ""),
                obj.optInt("steps", 0),
                obj.optLong("startedAt", System.currentTimeMillis() / 1000L),
                ask != null ? ask.optString("kind", "") : "",
                ask != null ? ask.optString("requestId", "") : "",
                obj.optString("sealed", ""),
                obj.optString("line", "")
            );
        }
    }

    private LiveTurnNotifications() {}

    public static boolean isActivityPush(Map<String, String> data) {
        return data != null && "1".equals(data.get("dusk_activity")) && notEmpty(data.get("threadId"));
    }

    static String idFor(String threadId) {
        return "live:" + threadId;
    }

    static String threadIdOf(String id) {
        if (id == null) return "";
        return id.startsWith("live:") ? id.substring("live:".length()) : id;
    }

    static String shortLabel(String phase, String step) {
        if ("needs-you".equals(phase)) return "Needs you";
        if ("done".equals(phase)) return "Done";
        if ("stopped".equals(phase)) return "Stopped";
        if (step == null) return "Thinking";
        switch (step) {
            case "web": return "Searching";
            case "read":
            case "fetch": return "Reading";
            case "write": return "Writing";
            case "edit": return "Editing";
            case "command": return "Running";
            case "search": return "Looking";
            case "tool": return "Working";
            default: return "Thinking";
        }
    }

    static String longLabel(String phase, String step, String askKind) {
        if ("needs-you".equals(phase)) {
            return "approve".equals(askKind) ? "Wants your approval" : "Has a question for you";
        }
        if ("done".equals(phase)) return "Done";
        if ("stopped".equals(phase)) return "Didn't finish";
        if (step == null) return "Thinking";
        switch (step) {
            case "web": return "Searching the web";
            case "read": return "Reading a file";
            case "fetch": return "Reading a page";
            case "write": return "Writing a file";
            case "edit": return "Editing a file";
            case "command": return "Running a command";
            case "search": return "Searching";
            case "tool": return "Working";
            default: return "Thinking";
        }
    }

    static String stepLine(int steps) {
        if (steps <= 0) return null;
        return steps == 1 ? "1 step" : steps + " steps";
    }

    static synchronized String start(Context context, Attributes attributes, State state) {
        if (attributes == null || state == null) return null;
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return null;
        saveAttributes(context, attributes);
        render(context, attributes, state, false, DISMISS_AFTER_MS);
        return idFor(attributes.threadId);
    }

    static synchronized void update(Context context, String id, State state) {
        String threadId = threadIdOf(id);
        Attributes attributes = loadAttributes(context, threadId);
        if (attributes == null || state == null) return;
        render(context, attributes, state, false, DISMISS_AFTER_MS);
    }

    static synchronized void end(Context context, String id, State state, boolean now) {
        String threadId = threadIdOf(id);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        Attributes attributes = loadAttributes(context, threadId);
        removeAttributes(context, threadId);
        if (manager == null) return;
        if (now || attributes == null || state == null) {
            manager.cancel(threadId, NOTIFICATION_ID);
            return;
        }
        render(context, attributes, state, true, DISMISS_AFTER_MS);
    }

    static synchronized List<Attributes> list(Context context) {
        List<Attributes> out = new ArrayList<>();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        for (Object value : prefs.getAll().values()) {
            if (!(value instanceof String)) continue;
            try {
                Attributes parsed = Attributes.fromJson(new JSONObject((String) value));
                if (parsed != null) out.add(parsed);
            } catch (JSONException ignored) {}
        }
        return out;
    }

    public static synchronized void handlePush(Context context, Map<String, String> data) {
        if (!isActivityPush(data)) return;
        String threadId = data.get("threadId");
        String event = value(data, "event");
        long startedAt = parseLong(data.get("startedAt"), System.currentTimeMillis() / 1000L);
        int steps = (int) parseLong(data.get("steps"), 0L);
        State state = new State(
            value(data, "phase"),
            value(data, "step"),
            steps,
            startedAt,
            value(data, "askKind"),
            value(data, "requestId"),
            value(data, "sealed"),
            ""
        );

        Attributes attributes = loadAttributes(context, threadId);
        if ("start".equals(event) || (attributes == null && notEmpty(data.get("botId")))) {
            String botId = value(data, "botId");
            String botName = notEmpty(data.get("botName")) ? data.get("botName") : context.getString(R.string.app_name);
            if (!botId.isEmpty()) {
                attributes = new Attributes(botId, botName, threadId, value(data, "groupId"), value(data, "color"), value(data, "body"), startedAt);
                saveAttributes(context, attributes);
            }
        }
        if (attributes == null) return;

        if ("end".equals(event) || state.isEnded()) {
            removeAttributes(context, threadId);
            long dismissAt = parseLong(data.get("dismissAt"), 0L);
            long remainingMs = dismissAt > 0 ? Math.max(5_000L, dismissAt * 1000L - System.currentTimeMillis()) : DISMISS_AFTER_MS;
            render(context, attributes, state, true, remainingMs);
            return;
        }
        render(context, attributes, state, false, DISMISS_AFTER_MS);
    }

    private static void render(Context context, Attributes attributes, State state, boolean ended, long dismissMs) {
        NotificationChannels.ensure(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null || !NotificationManagerCompat.from(context).areNotificationsEnabled()) return;

        String title = notEmpty(attributes.botName) ? attributes.botName : context.getString(R.string.app_name);
        String bodyText = resolveBodyText(context, state);
        String shortText = shortLabel(state.phase, state.step);
        String stepsText = stepLine(state.steps);
        boolean needsYou = "needs-you".equals(state.phase);
        boolean active = !ended && !state.isEnded();

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, NotificationChannels.LIVE_ACTIVITY)
            .setSmallIcon(R.drawable.ic_stat_duskbot)
            .setLargeIcon(PhoneNotifications.botAvatar(context, attributes.botId, title))
            .setContentTitle(title)
            .setContentText(bodyText)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(active)
            .setAutoCancel(!active)
            .setOnlyAlertOnce(!needsYou)
            .setContentIntent(actionIntent(context, attributes, state, "tap", false));

        if (stepsText != null) builder.setSubText(stepsText);

        if (active) {
            builder.setWhen(state.startedAt * 1000L)
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setRequestPromotedOngoing(true)
                .setShortCriticalText(shortText);
            if (needsYou) {
                builder.setStyle(new NotificationCompat.BigTextStyle().bigText(bodyText));
                addAskAction(context, builder, attributes, state);
            } else {
                builder.setStyle(new NotificationCompat.ProgressStyle().setProgressIndeterminate(true));
            }
        } else {
            builder.setShowWhen(true)
                .setWhen(System.currentTimeMillis())
                .setUsesChronometer(false)
                .setTimeoutAfter(dismissMs)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(bodyText));
        }

        manager.notify(attributes.threadId, NOTIFICATION_ID, builder.build());
    }

    private static String resolveBodyText(Context context, State state) {
        if ("done".equals(state.phase)) {
            if (!state.line.isEmpty()) return state.line;
            if (!state.sealed.isEmpty()) {
                String opened = PhoneNotifications.open(context, state.sealed, TURN_LINE_SALT);
                if (opened != null && !opened.isEmpty()) return opened;
            }
        }
        return longLabel(state.phase, state.step, state.askKind);
    }

    private static void addAskAction(Context context, NotificationCompat.Builder builder, Attributes attributes, State state) {
        if (state.requestId.isEmpty()) return;
        if ("approve".equals(state.askKind)) {
            builder.addAction(
                new NotificationCompat.Action.Builder(
                    0,
                    context.getString(R.string.notification_live_approve),
                    actionIntent(context, attributes, state, ACTION_APPROVE, true)
                ).setAuthenticationRequired(true).build()
            );
        } else if ("answer".equals(state.askKind)) {
            builder.addAction(
                new NotificationCompat.Action.Builder(
                    0,
                    context.getString(R.string.notification_live_answer),
                    actionIntent(context, attributes, state, ACTION_ANSWER, false)
                ).build()
            );
        }
    }

    private static PendingIntent actionIntent(Context context, Attributes attributes, State state, String actionId, boolean requiresAuth) {
        JSONObject data = new JSONObject();
        try {
            data.put("botId", attributes.botId);
            data.put("threadId", attributes.threadId);
            if (!attributes.groupId.isEmpty()) data.put("groupId", attributes.groupId);
            if (!state.requestId.isEmpty()) data.put("requestId", state.requestId);
        } catch (JSONException ignored) {}
        Intent launch = new Intent(context, MainActivity.class)
            .setAction(LIVE_ACTION)
            .putExtra(EXTRA_ACTION_ID, actionId)
            .putExtra(EXTRA_DATA, data.toString())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getActivity(context, (attributes.threadId + ":" + actionId + ":" + requiresAuth).hashCode(), launch, flags);
    }

    private static void saveAttributes(Context context, Attributes attributes) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(attributes.threadId, attributes.toJson().toString()).apply();
    }

    private static Attributes loadAttributes(Context context, String threadId) {
        if (threadId == null || threadId.isEmpty()) return null;
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(threadId, null);
        if (raw == null) return null;
        try {
            return Attributes.fromJson(new JSONObject(raw));
        } catch (JSONException ignored) {
            return null;
        }
    }

    private static void removeAttributes(Context context, String threadId) {
        if (threadId == null || threadId.isEmpty()) return;
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(threadId).apply();
    }

    private static long parseLong(String raw, long fallback) {
        if (raw == null || raw.isEmpty()) return fallback;
        try { return Long.parseLong(raw); } catch (NumberFormatException ignored) { return fallback; }
    }

    private static String value(Map<String, String> data, String key) {
        String v = data.get(key);
        return v == null ? "" : v;
    }

    private static boolean notEmpty(String v) {
        return v != null && !v.isEmpty();
    }
}
