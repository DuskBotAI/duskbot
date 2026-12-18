package bot.dusk.mobile.ui.viewers

import android.content.ClipData
import android.content.ClipboardManager
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.ReplyBlock
import bot.dusk.mobile.ui.chat.ReplyMarkdown
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.GeistMono
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.delay

/**
 * A reply's code block or table on the whole screen, on the chat's own ground as a text file opens: code in mono that
 * scrolls both ways and selects, a table drawn as the reply draws it. Close at the left, Copy at the right.
 */
@Composable
fun BlockViewer(block: ReplyBlock, onDismiss: () -> Unit) {
    val c = chatColors
    val context = LocalContext.current
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        BackHandler(onBack = onDismiss)
        DialogBars(c.app)
        val shown = remember { Animatable(0f) }
        LaunchedEffect(Unit) { shown.animateTo(1f, tween(200, easing = ChatMotion.easeOut)) }
        var copied by remember { mutableStateOf(false) }
        LaunchedEffect(copied) { if (copied) { delay(1400); copied = false } }
        Box(Modifier.fillMaxSize().graphicsLayer { alpha = shown.value }.background(c.app)) {
            Box(
                Modifier.fillMaxSize().verticalScroll(rememberScrollState())
                    .windowInsetsPadding(WindowInsets.statusBars).padding(top = 60.dp)
                    .windowInsetsPadding(WindowInsets.navigationBars)
                    .padding(bottom = 24.dp),
            ) {
                if (block.table) {
                    SelectionContainer(Modifier.padding(horizontal = ChatDims.side)) { ReplyMarkdown(block.text) }
                } else {
                    SelectionContainer(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState())) {
                        Text(
                            block.text,
                            style = ChatBase.copy(fontFamily = GeistMono, fontSize = 13.sp, lineHeight = 20.sp, color = c.ink),
                            softWrap = false,
                            modifier = Modifier.padding(horizontal = ChatDims.side),
                        )
                    }
                }
            }
            BlockKeys(
                title = if (block.table) "Table" else block.lang ?: "Code",
                copied = copied,
                onClose = onDismiss,
                onCopy = {
                    context.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("dusk bot", block.text))
                    copied = true
                },
            )
        }
    }
}

/** The text viewer's top keys: 44 discs on a faint ink ground, the title between them. */
@Composable
private fun BoxScope.BlockKeys(title: String, copied: Boolean, onClose: () -> Unit, onCopy: () -> Unit) {
    val c = chatColors
    Row(
        Modifier.align(Alignment.TopCenter).fillMaxWidth().background(c.app).windowInsetsPadding(WindowInsets.statusBars).padding(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        BlockKey(R.drawable.home_close, "Close", onClose)
        Text(
            title,
            style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold, color = c.ink, textAlign = TextAlign.Center),
            maxLines = 1, overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f).padding(horizontal = 12.dp),
        )
        Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
            BlockKey(if (copied) R.drawable.chat_check else R.drawable.chat_copy, if (copied) "Copied" else "Copy", onCopy)
        }
    }
}

@Composable
private fun BlockKey(icon: Int, label: String, onClick: () -> Unit) {
    val c = chatColors
    Box(
        Modifier.size(DuskSize.touch).clip(CircleShape).background(c.ink.copy(alpha = 0.06f))
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, Modifier.size(20.dp), tint = c.ink) }
}
