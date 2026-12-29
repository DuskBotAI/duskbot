package bot.dusk.mobile.push

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.ui.graphics.toArgb
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.drawable.IconCompat
import bot.dusk.core.Dusk
import bot.dusk.mobile.R
import bot.dusk.mobile.system.RecentBots
import bot.dusk.mobile.ui.chat.MascotBodies
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.LightDuskColors
import bot.dusk.mobile.ui.theme.botFill
import bot.dusk.mobile.ui.theme.identity
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.math.floor
import kotlin.math.roundToInt

/** A bot as its notifications draw it: the name, identity colour and mascot home uses. A room has its initial instead. */
@Serializable
data class BotFace(val id: String, val name: String, val color: String?, val body: String? = null, val room: Boolean = false) {
    val initial: String get() = name.trim().firstOrNull { it.isLetterOrDigit() }?.uppercase() ?: "?"
}

/**
 * Bot names and colours for notifications, read from the live home list and kept on disk, so a push that wakes a cold
 * process still draws the bot's own colour.
 */
object BotFaces {
    private const val FILE = "push_bot_faces"
    private val json = Json { ignoreUnknownKeys = true }

    fun find(context: Context, dusk: Dusk?, botId: String, fallbackName: String?): BotFace {
        val live = dusk?.session?.home?.state?.value?.let { h ->
            h.bots.firstOrNull { it.id == botId }?.let { BotFace(it.id, it.name, it.color, MascotBodies.resolve(it.mascotBody)) }
                ?: h.groups.firstOrNull { it.id == botId }?.let { BotFace(it.id, it.name, null, room = true) }
        }
        val prefs = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        if (live != null) {
            val text = json.encodeToString(BotFace.serializer(), live)
            if (prefs.getString(botId, null) != text) prefs.edit().putString(botId, text).apply()
            return live
        }
        val saved = prefs.getString(botId, null)?.let { runCatching { json.decodeFromString(BotFace.serializer(), it) }.getOrNull() }
        return saved?.let { if (fallbackName != null) it.copy(name = fallbackName) else it }
            ?: RecentBots.read(context).firstOrNull { it.id == botId }?.let { BotFace(it.id, it.name, it.color, it.body) }
            ?: BotFace(botId, fallbackName ?: context.getString(R.string.app_name), null)
    }

    /** The colour the phone tints the notification's small icon and name with. */
    fun accent(face: BotFace): Int = botFill(face.color, dark = false).mascot.toArgb()

    /** The status bar's mark: the bot's own mascot, eyes cut out; dusk bot's for a room or a bot this phone has not met. */
    fun statusIcon(context: Context, face: BotFace): IconCompat {
        val body = face.body ?: return IconCompat.createWithResource(context, R.drawable.ic_stat_duskbot)
        val bitmap = Bitmap.createBitmap(STATUS_PX, STATUS_PX, Bitmap.Config.ARGB_8888)
        drawMascot(Canvas(bitmap), body, STATUS_PX, STATUS_PX.toFloat(), 0xFFFFFFFF.toInt(), eye = null)
        return IconCompat.createWithBitmap(bitmap)
    }

    /** The bot's mascot on a soft disc of its colour; a room or a bot this phone has not met shows its initial. */
    fun disc(context: Context, face: BotFace, px: Int, adaptive: Boolean = false): Bitmap {
        val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        fun ground(color: Int) {
            if (adaptive) canvas.drawColor(color) else canvas.drawCircle(px / 2f, px / 2f, px / 2f, Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color })
        }
        // an adaptive icon shows only its middle 72 of 108
        val shown = px * if (adaptive) 72f / 108f else 1f
        val body = face.body
        if (body != null) {
            val ink = accent(face)
            ground(0xFFF4F4F2.toInt())
            ground(ColorUtils.setAlphaComponent(ink, 0x24))
            drawMascot(canvas, body, px, shown * 0.84f, ink, eye = 0xFFFFFFFF.toInt())
            return bitmap
        }
        val dark = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        val fill = (if (dark) DarkDuskColors else LightDuskColors).identity(face.color)
        ground(fill.bubble.toArgb())
        val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fill.ink.toArgb()
            typeface = runCatching { ResourcesCompat.getFont(context, R.font.geist) }.getOrNull()?.let { Typeface.create(it, 500, false) } ?: Typeface.DEFAULT
            textSize = shown * 0.42f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(face.initial, px / 2f, px / 2f - (text.descent() + text.ascent()) / 2f, text)
        return bitmap
    }

    /** The mascot's still frame, [side] across in the middle of a [px] square; [eye] null cuts the eyes out. */
    private fun drawMascot(canvas: Canvas, body: String, px: Int, side: Float, ink: Int, eye: Int?) {
        val sprite = MascotBodies.sprite(body)
        val unit = (side / sprite.g * sprite.scale).roundToInt().coerceAtLeast(1).toFloat()
        val left = floor(side * sprite.ox + (px - sprite.w * unit) / 2f)
        val top = floor(px / 2f + side * sprite.oy + sprite.g * unit / 2f) - sprite.h * unit
        fun eyeAt(x: Int, y: Int) = listOf(sprite.leftEye, sprite.rightEye).any { (ex, ey, w, h) -> x in ex until ex + w && y in ey until ey + h }
        val paint = Paint()
        for (y in 0 until sprite.h) for (x in 0 until sprite.w) {
            if (!sprite.solid(x, y)) continue
            paint.color = if (eyeAt(x, y)) eye ?: continue else ink
            canvas.drawRect(left + x * unit, top + y * unit, left + (x + 1) * unit, top + (y + 1) * unit, paint)
        }
    }

    private const val STATUS_PX = 96
}
