package bot.dusk.mobile;

import android.app.NotificationChannel;
import android.app.NotificationChannelGroup;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import java.util.Arrays;

public final class NotificationChannels {

    public static final String GROUP_ID = "dusk_notifications";
    public static final String MESSAGES = "messages";
    public static final String APPROVALS = "approvals";
    public static final String ALERTS = "alerts";

    private NotificationChannels() {}

    public static String channelFor(String kind) {
        if (kind == null || kind.isEmpty()) return MESSAGES;
        switch (kind) {
            case "approval":
            case "question":
            case "sign-in":
            case "secret":
                return APPROVALS;
            case "routine-failed":
            case "routine-deferred":
            case "turn-failed":
            case "incident":
            case "spend":
            case "notice":
                return ALERTS;
            default:
                return MESSAGES;
        }
    }

    public static void ensure(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        manager.createNotificationChannelGroup(
            new NotificationChannelGroup(GROUP_ID, context.getString(R.string.notification_channel_group_dusk))
        );

        NotificationChannel messages = new NotificationChannel(
            MESSAGES, context.getString(R.string.notification_channel_messages), NotificationManager.IMPORTANCE_HIGH
        );
        messages.setDescription(context.getString(R.string.notification_channel_messages_desc));
        messages.setGroup(GROUP_ID);

        NotificationChannel approvals = new NotificationChannel(
            APPROVALS, context.getString(R.string.notification_channel_approvals), NotificationManager.IMPORTANCE_HIGH
        );
        approvals.setDescription(context.getString(R.string.notification_channel_approvals_desc));
        approvals.setGroup(GROUP_ID);

        NotificationChannel alerts = new NotificationChannel(
            ALERTS, context.getString(R.string.notification_channel_alerts), NotificationManager.IMPORTANCE_DEFAULT
        );
        alerts.setDescription(context.getString(R.string.notification_channel_alerts_desc));
        alerts.setGroup(GROUP_ID);

        manager.createNotificationChannels(Arrays.asList(messages, approvals, alerts));
    }
}
