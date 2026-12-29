package bot.dusk.mobile.system

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import androidx.core.app.Person
import androidx.core.content.LocusIdCompat
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.drawable.IconCompat
import androidx.compose.ui.graphics.toArgb
import bot.dusk.mobile.R
import bot.dusk.mobile.push.BotFace
import bot.dusk.mobile.push.BotFaces
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.LightDuskColors
import bot.dusk.mobile.ui.theme.identity

/**
 * Launcher shortcuts and share targets, one per recent bot: long-press the app icon to open a bot's chat (or drag it
 * to the home screen to pin it), and the share sheet offers "Send to {bot}" directly. The static "New chat" lives in
 * res/xml/shortcuts.xml.
 */
object BotShortcuts {
    /** Matches the share-target category in res/xml/shortcuts.xml. */
    const val SHARE_CATEGORY = "bot.dusk.mobile.category.SEND_TO_BOT"
    private const val PREFIX = "bot:"
    private const val SHOWN = 4

    fun idOf(botId: String) = PREFIX + botId

    fun botOf(shortcutId: String): String? = shortcutId.takeIf { it.startsWith(PREFIX) }?.removePrefix(PREFIX)

    fun publish(context: Context, bots: List<RecentBot>) {
        val shown = bots.take(SHOWN.coerceAtMost(ShortcutManagerCompat.getMaxShortcutCountPerActivity(context) - 1).coerceAtLeast(0))
        val infos = shown.mapIndexed { rank, bot -> info(context, bot, rank) }
        runCatching { ShortcutManagerCompat.setDynamicShortcuts(context, infos) }
        // pinned copies of bots that left the list keep their name and colour; bots that are gone stop working
        val live = bots.associateBy { idOf(it.id) }
        val pinned = runCatching { ShortcutManagerCompat.getShortcuts(context, ShortcutManagerCompat.FLAG_MATCH_PINNED) }.getOrDefault(emptyList())
        val (kept, gone) = pinned.filter { it.id.startsWith(PREFIX) }.partition { it.id in live }
        val stale = kept.filter { s -> shown.none { idOf(it.id) == s.id } }.mapNotNull { s -> live[s.id]?.let { info(context, it, 0) } }
        if (stale.isNotEmpty()) runCatching { ShortcutManagerCompat.updateShortcuts(context, stale) }
        if (gone.isNotEmpty()) runCatching { ShortcutManagerCompat.disableShortcuts(context, gone.map { it.id }, "This bot was removed") }
    }

    /** The place was unlinked: nothing points at its bots any more. */
    fun clear(context: Context) {
        runCatching { ShortcutManagerCompat.removeAllDynamicShortcuts(context) }
    }

    /** Ranks [botId] up in the launcher and the share sheet. */
    fun used(context: Context, botId: String) {
        runCatching { ShortcutManagerCompat.reportShortcutUsed(context, idOf(botId)) }
    }

    private fun info(context: Context, bot: RecentBot, rank: Int): ShortcutInfoCompat {
        val id = idOf(bot.id)
        return ShortcutInfoCompat.Builder(context, id)
            .setShortLabel(bot.name)
            // no long label: the phone titles this chat's notifications with it
            // the notification of its chat shows this same icon
            .setIcon(IconCompat.createWithAdaptiveBitmap(BotFaces.disc(context, BotFace(bot.id, bot.name, bot.color, bot.body), ICON_PX, adaptive = true)))
            .setIntent(Launches.view(context, Launches.openLink(bot.id, bot.threadId)))
            .setCategories(setOf(SHARE_CATEGORY))
            .setLongLived(true)
            .setLocusId(LocusIdCompat(id))
            .setPerson(Person.Builder().setName(bot.name).setKey(id).build())
            .setRank(rank)
            .build()
    }

    /** An adaptive-icon sized swatch: the bot's identity colour edge to edge with its initial in the safe zone. */
    fun swatch(context: Context, bot: RecentBot, px: Int, round: Boolean = false, dark: Boolean = false): Bitmap {
        val fill = (if (dark) DarkDuskColors else LightDuskColors).identity(bot.color)
        val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fill.bubble.toArgb() }
        if (round) canvas.drawCircle(px / 2f, px / 2f, px / 2f, paint) else canvas.drawColor(fill.bubble.toArgb())
        val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fill.ink.toArgb()
            typeface = geist(context)
            // the home swatch sets its initial at 40% of the disc; an adaptive icon shows only the middle 66 of 108
            textSize = px * if (round) 0.4f else 0.4f * 66f / 108f
            textAlign = Paint.Align.CENTER
        }
        val y = px / 2f - (text.descent() + text.ascent()) / 2f
        canvas.drawText(bot.initial, px / 2f, y, text)
        return bitmap
    }

    private fun geist(context: Context): Typeface =
        runCatching { ResourcesCompat.getFont(context, R.font.geist) }.getOrNull()?.let { Typeface.create(it, 400, false) } ?: Typeface.DEFAULT

    private const val ICON_PX = 216
}
