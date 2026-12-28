package bot.dusk.mobile;

import android.content.Intent;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Android TurnActivityBridge implementation backed by LiveTurnNotifications (Android 16 promoted Live Updates
 * with silent ongoing fallback on older Android) and FCM activity pushes when the app is closed.
 */
@CapacitorPlugin(name = "DuskTurnActivity")
public class TurnActivityPlugin extends Plugin {

    private static final List<JSObject> pendingActions = new ArrayList<>();

    @Override
    public void load() {
        take(getActivity().getIntent());
        emitFcmStartToken();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        take(intent);
    }

    private void take(Intent intent) {
        if (intent == null || !LiveTurnNotifications.LIVE_ACTION.equals(intent.getAction())) return;
        String actionId = intent.getStringExtra(LiveTurnNotifications.EXTRA_ACTION_ID);
        String raw = intent.getStringExtra(LiveTurnNotifications.EXTRA_DATA);
        intent.removeExtra(LiveTurnNotifications.EXTRA_ACTION_ID);
        intent.removeExtra(LiveTurnNotifications.EXTRA_DATA);
        if (raw == null) return;
        JSObject action = new JSObject();
        try {
            action.put("actionId", actionId == null || actionId.isEmpty() ? "tap" : actionId);
            action.put("data", new JSObject(raw));
        } catch (JSONException ignored) {
            return;
        }
        synchronized (pendingActions) {
            if (hasListeners("action")) notifyListeners("action", action);
            else pendingActions.add(action);
        }
    }

    @Override
    public void addListener(PluginCall call) {
        super.addListener(call);
        if ("action".equals(call.getString("eventName"))) {
            synchronized (pendingActions) {
                for (JSObject action : pendingActions) notifyListeners("action", action);
                pendingActions.clear();
            }
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        JSObject attrsObj = call.getObject("attributes");
        JSObject stateObj = call.getObject("state");
        LiveTurnNotifications.Attributes attrs = LiveTurnNotifications.Attributes.fromJson(attrsObj);
        LiveTurnNotifications.State state = LiveTurnNotifications.State.fromJson(stateObj);
        if (attrs == null || state == null) {
            call.reject("attributes and state are required", "invalid");
            return;
        }
        String id = LiveTurnNotifications.start(getContext(), attrs, state);
        JSObject out = new JSObject();
        if (id != null) {
            out.put("id", id);
            emitFcmToken(id, attrs.threadId, state.startedAt);
        }
        call.resolve(out);
    }

    @PluginMethod
    public void update(PluginCall call) {
        String id = call.getString("id");
        LiveTurnNotifications.State state = LiveTurnNotifications.State.fromJson(call.getObject("state"));
        if (id != null && state != null) LiveTurnNotifications.update(getContext(), id, state);
        call.resolve();
    }

    @PluginMethod
    public void end(PluginCall call) {
        String id = call.getString("id");
        LiveTurnNotifications.State state = LiveTurnNotifications.State.fromJson(call.getObject("state"));
        boolean now = Boolean.TRUE.equals(call.getBoolean("now", false));
        if (id != null) LiveTurnNotifications.end(getContext(), id, state, now);
        call.resolve();
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray activities = new JSArray();
        for (LiveTurnNotifications.Attributes one : LiveTurnNotifications.list(getContext())) {
            JSObject entry = new JSObject();
            entry.put("id", LiveTurnNotifications.idFor(one.threadId));
            entry.put("botId", one.botId);
            entry.put("threadId", one.threadId);
            entry.put("startedAt", one.startedAt);
            activities.put(entry);
        }
        call.resolve(new JSObject().put("activities", activities));
    }

    @PluginMethod
    public void lineKey(PluginCall call) {
        String key = PhoneNotifications.previewKey(getContext());
        JSObject out = new JSObject();
        if (key != null) out.put("key", key);
        call.resolve(out);
    }

    private void emitFcmStartToken() {
        if (!firebaseReady()) return;
        try {
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener((token) -> {
                if (token == null || token.isEmpty()) return;
                notifyListeners("startToken", new JSObject().put("token", token), true);
            });
        } catch (RuntimeException ignored) {}
    }

    private void emitFcmToken(String id, String threadId, long startedAt) {
        if (!firebaseReady()) return;
        try {
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener((token) -> {
                if (token == null || token.isEmpty()) return;
                JSObject payload = new JSObject();
                payload.put("id", id);
                payload.put("threadId", threadId);
                payload.put("token", token);
                payload.put("startedAt", startedAt);
                notifyListeners("token", payload, true);
            });
        } catch (RuntimeException ignored) {}
    }

    private boolean firebaseReady() {
        try {
            return !FirebaseApp.getApps(getContext()).isEmpty();
        } catch (RuntimeException ignored) {
            return false;
        }
    }
}
