package bot.dusk.mobile.ui.chat

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * Reports a bot's reply to the dusk bot team by mail, as the iPhone app does. On a phone with no mail app the report is
 * copied and the address said instead.
 */
object ReplyReport {
    private const val ADDRESS = "hello@dusk.bot"
    const val COPIED = "No mail app here. The report is copied, send it to $ADDRESS"

    /** False when nothing could take the mail; the report is on the clipboard then. */
    fun send(context: Context, messageId: String, text: String): Boolean {
        val body = "This reply from one of my bots seemed harmful or wrong:\n\n${text.take(1500)}\n\n(Message $messageId)\n\nWhat was wrong with it:\n"
        val mail = Uri.parse("mailto:$ADDRESS?subject=${Uri.encode("Report a bot reply")}&body=${Uri.encode(body)}")
        return try {
            context.startActivity(Intent(Intent.ACTION_SENDTO, mail))
            true
        } catch (_: ActivityNotFoundException) {
            context.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("dusk bot", body))
            false
        }
    }
}
