package bot.dusk.mobile.push

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.ui.graphics.toArgb
import androidx.core.content.res.ResourcesCompat
import bot.dusk.core.Dusk
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.LightDuskColors
import bot.dusk.mobile.ui.theme.identity
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** A bot as its notifications draw it: the name and identity colour its chat uses. */
@Serializable
data class BotFace(val id: String, val name: String, val color: String?) {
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
            h.bots.firstOrNull { it.id == botId }?.let { BotFace(it.id, it.name, it.color) }
                ?: h.groups.firstOrNull { it.id == botId }?.let { BotFace(it.id, it.name, null) }
        }
        val prefs = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        if (live != null) {
            val text = json.encodeToString(BotFace.serializer(), live)
            if (prefs.getString(botId, null) != text) prefs.edit().putString(botId, text).apply()
            return live
        }
        val saved = prefs.getString(botId, null)?.let { runCatching { json.decodeFromString(BotFace.serializer(), it) }.getOrNull() }
        return saved?.let { if (fallbackName != null) it.copy(name = fallbackName) else it }
            ?: BotFace(botId, fallbackName ?: context.getString(R.string.app_name), null)
    }

    /** A round disc in the bot's identity colour with its initial, as home draws it, in the phone's light or dark scheme. */
    fun disc(context: Context, face: BotFace, px: Int, adaptive: Boolean = false): Bitmap {
        val dark = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        val fill = (if (dark) DarkDuskColors else LightDuskColors).identity(face.color)
        val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fill.bubble.toArgb() }
        if (adaptive) canvas.drawColor(fill.bubble.toArgb()) else canvas.drawCircle(px / 2f, px / 2f, px / 2f, paint)
        val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = fill.ink.toArgb()
            typeface = runCatching { ResourcesCompat.getFont(context, R.font.geist) }.getOrNull()?.let { Typeface.create(it, 500, false) } ?: Typeface.DEFAULT
            // an adaptive icon shows only its middle 66 of 108
            textSize = px * if (adaptive) 0.4f * 66f / 108f else 0.42f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(face.initial, px / 2f, px / 2f - (text.descent() + text.ascent()) / 2f, text)
        return bitmap
    }
}
