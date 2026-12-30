package bot.dusk.mobile.ui.chat

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import bot.dusk.core.model.WireMessage
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType

/**
 * "Delete from here down" is offered on a landed message of the visible branch, never the first one: the place keeps
 * the first message, since a conversation cut to nothing comes back whole.
 */
fun canDeleteFrom(row: ChatRow, branch: List<WireMessage>): Boolean {
    if (row.status != null || row.id.startsWith("local:")) return false
    val at = branch.indexOfFirst { it.id == row.id }
    return at > 0
}

/** Asks before the message and everything after it leave the chat and the bot's memory of it. */
@Composable
fun DeleteFromHereDialog(onDismiss: () -> Unit, onDelete: () -> Unit) {
    val c = DuskTheme.colors
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = c.menu,
        shape = DuskShapes.tile,
        title = { Text("Delete from here down?", style = DuskType.emptyTitle, color = c.ink) },
        text = {
            Text(
                "This message and everything after it leave the chat, and the bot won't see them when it next replies.",
                style = DuskType.emptyBody, color = c.inkSecondary,
            )
        },
        confirmButton = { TextButton(onClick = onDelete) { Text("Delete", style = DuskType.quietButton, color = c.danger) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", style = DuskType.quietButton, color = c.inkSecondary) } },
    )
}
