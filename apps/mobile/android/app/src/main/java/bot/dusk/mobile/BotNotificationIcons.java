package bot.dusk.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Map;

/**
 * Maps each bot's pixel mascot body id to its monochrome Android status-bar vector drawable
 * and persists per-bot look metadata (body id and hex accent colour) alongside cached avatars.
 */
final class BotNotificationIcons {

    private static final String PREFS = "dusk_notification_bot_meta";
    private static final String SEP = "|";

    static final class Meta {
        final String body;
        final String color;

        Meta(String body, String color) {
            this.body = body == null ? "" : body;
            this.color = color == null ? "" : color;
        }
    }

    private BotNotificationIcons() {}

    static int smallIconFor(String body) {
        if (body == null || body.isEmpty()) return R.drawable.ic_stat_duskbot;
        switch (body) {
            case "kit": return R.drawable.ic_stat_body_kit;
            case "pip": return R.drawable.ic_stat_body_pip;
            case "hop": return R.drawable.ic_stat_body_hop;
            case "bruin": return R.drawable.ic_stat_body_bruin;
            case "boo": return R.drawable.ic_stat_body_boo;
            case "mochi": return R.drawable.ic_stat_body_mochi;
            case "loaf": return R.drawable.ic_stat_body_loaf;
            case "cheep": return R.drawable.ic_stat_body_cheep;
            case "ribbit": return R.drawable.ic_stat_body_ribbit;
            case "goo": return R.drawable.ic_stat_body_goo;
            case "puff": return R.drawable.ic_stat_body_puff;
            case "sprout": return R.drawable.ic_stat_body_sprout;
            case "drip": return R.drawable.ic_stat_body_drip;
            case "hearty": return R.drawable.ic_stat_body_hearty;
            case "starry": return R.drawable.ic_stat_body_starry;
            case "hoot": return R.drawable.ic_stat_body_hoot;
            case "boxo": return R.drawable.ic_stat_body_boxo;
            case "egg": return R.drawable.ic_stat_body_egg;
            case "wisp": return R.drawable.ic_stat_body_wisp;
            case "tofu": return R.drawable.ic_stat_body_tofu;
            default: return R.drawable.ic_stat_duskbot;
        }
    }

    static Integer parseColor(String hex) {
        if (hex == null || hex.length() != 7 || hex.charAt(0) != '#') return null;
        try {
            return 0xFF000000 | Integer.parseInt(hex.substring(1), 16);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    static String encode(Meta meta) {
        return meta.body + SEP + meta.color;
    }

    static Meta decode(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        int at = raw.indexOf(SEP);
        if (at < 0) return new Meta(raw, "");
        return new Meta(raw.substring(0, at), raw.substring(at + 1));
    }

    static void saveMeta(Context context, Map<String, Meta> entries) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit().clear();
        for (Map.Entry<String, Meta> entry : entries.entrySet()) {
            if (entry.getKey() != null && !entry.getKey().isEmpty() && entry.getValue() != null) {
                editor.putString(entry.getKey(), encode(entry.getValue()));
            }
        }
        editor.apply();
    }

    static Meta loadMeta(Context context, String botId) {
        if (botId == null || botId.isEmpty()) return null;
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return decode(prefs.getString(botId, null));
    }
}
