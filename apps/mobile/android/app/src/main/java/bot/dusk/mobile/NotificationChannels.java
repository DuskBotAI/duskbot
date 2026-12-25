package bot.dusk.mobile;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import java.util.Arrays;

public final class NotificationChannels {

    public static final String MESSAGES = "messages";
    public static final String LIVE_ACTIVITY = "live_activity";

    private NotificationChannels() {}

    public static void ensure(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;

        NotificationChannel messages = new NotificationChannel(
            MESSAGES, context.getString(R.string.notification_channel_messages), NotificationManager.IMPORTANCE_HIGH
        );

        // Android 16 promoted Live Updates require importance above IMPORTANCE_MIN; silent DEFAULT keeps step updates quiet.
        NotificationChannel live = new NotificationChannel(
            LIVE_ACTIVITY, context.getString(R.string.notification_channel_live_activity), NotificationManager.IMPORTANCE_DEFAULT
        );
        live.setDescription(context.getString(R.string.notification_channel_live_activity_desc));
        live.setSound(null, null);
        live.enableVibration(false);
        live.setShowBadge(false);

        manager.createNotificationChannels(Arrays.asList(messages, live));
    }
}
