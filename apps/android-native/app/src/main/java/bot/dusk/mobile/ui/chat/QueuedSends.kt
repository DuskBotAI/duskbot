package bot.dusk.mobile.ui.chat

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.core.chat.QueuedSend
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.chatColors

private val QueueShape = RoundedCornerShape(ChatDims.composerRadius)

/**
 * Messages waiting behind the bot's running turn, over the composer: each one's words, Edit (words only) and Delete; the first one
 * also offers Send now while the bot works, which adds the queue to what the bot is doing.
 */
@Composable
fun QueuedSends(
    items: List<QueuedSend>,
    canSendNow: Boolean,
    sending: Boolean,
    reduceMotion: Boolean,
    onSendNow: () -> Unit,
    onEdit: (QueuedSend) -> Unit,
    editable: (QueuedSend) -> Boolean,
    onDelete: (QueuedSend) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = chatColors
    // the last list stays drawn while the strip leaves
    val last = remember { arrayOf(items) }
    if (items.isNotEmpty()) last[0] = items
    val shown = last[0]
    AnimatedVisibility(
        items.isNotEmpty(), modifier,
        enter = if (reduceMotion) fadeIn(tween(160)) else fadeIn(tween(200, easing = ChatMotion.easeOut)) + expandVertically(tween(200, easing = ChatMotion.easeOut), expandFrom = Alignment.Bottom),
        exit = if (reduceMotion) fadeOut(tween(130)) else fadeOut(tween(130, easing = ChatMotion.easeOut)) + shrinkVertically(tween(160, easing = ChatMotion.easeOut), shrinkTowards = Alignment.Bottom),
    ) {
        Column(
            Modifier.padding(horizontal = 12.dp).fillMaxWidth().glassLift(QueueShape, c.dark).duskGlass(DuskGlassStyle.Pill, QueueShape).clip(QueueShape)
                .semantics { liveRegion = LiveRegionMode.Polite; contentDescription = if (shown.size == 1) "1 queued message" else "${shown.size} queued messages" },
        ) {
            shown.forEachIndexed { i, item ->
                if (i > 0) HorizontalDivider(Modifier.padding(start = 38.dp), thickness = 0.5.dp, color = c.ink.copy(alpha = 0.08f))
                Row(
                    Modifier.fillMaxWidth().heightIn(min = ChatDims.touch).padding(start = 14.dp, end = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(painterResource(R.drawable.settings_ic_schedule), null, tint = c.inkSecondary, modifier = Modifier.size(16.dp))
                    Text(
                        plainQueued(item.text), Modifier.weight(1f),
                        style = ChatBase.copy(fontSize = 14.sp, lineHeight = 18.sp, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis,
                    )
                    if (i == 0 && canSendNow) {
                        Box(
                            Modifier.heightIn(min = ChatDims.touch).clip(RoundedCornerShape(10.dp))
                                .clickable(enabled = !sending, role = Role.Button, onClickLabel = if (shown.size > 1) "Add all ${shown.size} queued messages to what the bot is doing now" else "Add this message to what the bot is doing now", onClick = onSendNow)
                                .padding(horizontal = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                if (sending) "Sending…" else if (shown.size > 1) "Send all now" else "Send now",
                                style = ChatBase.copy(fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium, color = if (sending) c.inkTertiary else c.inkSecondary),
                            )
                        }
                    }
                    if (editable(item)) QueueKey(R.drawable.onb_ic_edit, "Edit queued message ${i + 1} of ${shown.size}") { onEdit(item) }
                    QueueKey(R.drawable.onb_ic_delete, "Delete queued message ${i + 1} of ${shown.size}") { onDelete(item) }
                }
            }
        }
    }
}

@Composable
private fun QueueKey(icon: Int, label: String, onClick: () -> Unit) {
    val c = chatColors
    Box(
        Modifier.size(ChatDims.touch).clip(RoundedCornerShape(50)).clickable(role = Role.Button, onClick = onClick).semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, tint = c.inkSecondary, modifier = Modifier.size(16.dp)) }
}

