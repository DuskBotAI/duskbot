package bot.dusk.mobile.ui.viewers

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import bot.dusk.core.Dusk
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.chatColors
import java.io.File
import java.util.Locale

/** The viewer's ground: media and documents sit on near-black, text files on the chat's own ground. */
internal class ViewerLook(val ground: Color, val ink: Color, val inkSecondary: Color, val key: Color)

private val Night = ViewerLook(Color(0xFF0A0A0C), Color(0xFFF5F5F5), Color(0xADF5F5F5), Color(0x24F5F5F5))

/**
 * A file a message shares, opened in place: video and audio play, PDFs page and zoom, Markdown and text read. Anything
 * else downloads and opens in the app the phone uses for it. Back or the close key puts it away.
 */
@Composable
fun AttachmentViewer(dusk: Dusk, file: SharedFile, onDismiss: () -> Unit) {
    val c = chatColors
    val look = when (file.kind) {
        FileKind.Markdown, FileKind.Text, FileKind.Other -> ViewerLook(c.app, c.ink, c.inkSecondary, c.ink.copy(alpha = 0.06f))
        else -> Night
    }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        BackHandler(onBack = onDismiss)
        DialogBars(look.ground)
        val shown = remember { Animatable(0f) }
        LaunchedEffect(Unit) { shown.animateTo(1f, tween(200, easing = ChatMotion.easeOut)) }
        val context = LocalContext.current
        val load = rememberFileLoad(dusk, file)
        var title by remember { mutableStateOf<String?>(null) }
        var noApp by remember { mutableStateOf(false) }
        val state = load.state
        if (file.kind == FileKind.Other && state is FileState.Ready && !noApp) {
            LaunchedEffect(state.file) { if (openElsewhere(context, state.file, file.mime)) onDismiss() else noApp = true }
        }
        Box(Modifier.fillMaxSize().graphicsLayer { alpha = shown.value }.background(look.ground)) {
            when {
                state is FileState.Ready && file.kind == FileKind.Video -> MediaPlayer(state.file, video = true, name = file.name, look = look)
                state is FileState.Ready && file.kind == FileKind.Audio -> MediaPlayer(state.file, video = false, name = file.name, look = look)
                state is FileState.Ready && file.kind == FileKind.Pdf -> PdfPages(state.file, look) { title = it }
                state is FileState.Ready && (file.kind == FileKind.Markdown || file.kind == FileKind.Text) -> TextFile(state.file, markdown = file.kind == FileKind.Markdown)
                state is FileState.Ready && noApp -> Message(look, file.name, "No app on this phone opens this kind of file. Share it to save it or send it on.")
                state is FileState.Failed -> Failed(look) { load.retry() }
                state is FileState.Loading -> Downloading(look, file.name, state)
                else -> Downloading(look, file.name, FileState.Loading(0, null))
            }
            TopKeys(
                look = look,
                title = title ?: if (file.kind == FileKind.Markdown || file.kind == FileKind.Text) file.name else null,
                onClose = onDismiss,
                onShare = (state as? FileState.Ready)?.let { r -> { shareFile(context, r.file, file.mime) } },
            )
        }
    }
}

/** Close at the left, an optional title in the middle, share at the right: 44 keys as the picture viewer has them. */
@Composable
private fun BoxScope.TopKeys(look: ViewerLook, title: String?, onClose: () -> Unit, onShare: (() -> Unit)?) {
    Row(
        Modifier.align(Alignment.TopCenter).fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Key(look, R.drawable.home_close, "Close", onClose)
        Text(
            title.orEmpty(),
            style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold, color = look.ink, textAlign = TextAlign.Center),
            maxLines = 1, overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f).padding(horizontal = 12.dp),
        )
        if (onShare != null) Key(look, R.drawable.chat_share, "Share", onShare) else Spacer(Modifier.size(DuskSize.touch))
    }
}

@Composable
private fun Key(look: ViewerLook, icon: Int, label: String, onClick: () -> Unit) {
    Box(
        Modifier.size(DuskSize.touch).clip(CircleShape).background(look.key)
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, Modifier.size(20.dp), tint = look.ink) }
}

@Composable
private fun BoxScope.Downloading(look: ViewerLook, name: String, state: FileState.Loading) {
    Column(Modifier.align(Alignment.Center).padding(horizontal = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(name, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = look.ink), maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        Spacer(Modifier.height(14.dp))
        val total = state.total
        val track = look.ink.copy(alpha = 0.12f)
        if (total != null) {
            LinearProgressIndicator(progress = { (state.read.toFloat() / total).coerceIn(0f, 1f) }, color = look.ink, trackColor = track, modifier = Modifier.width(160.dp).clip(RoundedCornerShape(50)), drawStopIndicator = {})
        } else {
            LinearProgressIndicator(color = look.ink, trackColor = track, modifier = Modifier.width(160.dp).clip(RoundedCornerShape(50)))
        }
        Spacer(Modifier.height(10.dp))
        Text(
            if (total != null) "${megabytes(state.read)} of ${megabytes(total)}" else "Downloading",
            style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = look.inkSecondary, fontFeatureSettings = "tnum"),
        )
    }
}

@Composable
private fun BoxScope.Failed(look: ViewerLook, onRetry: () -> Unit) {
    Column(Modifier.align(Alignment.Center).padding(horizontal = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text("This file didn't load", style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = look.ink))
        Spacer(Modifier.height(4.dp))
        Text("Check your connection and try again.", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = look.inkSecondary), textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))
        Row(
            Modifier.clip(RoundedCornerShape(50)).background(look.key).clickable(role = Role.Button, onClickLabel = "Try again", onClick = onRetry)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Icon(painterResource(R.drawable.chat_refresh), null, Modifier.size(16.dp), tint = look.ink)
            Text("Try again", style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = look.ink))
        }
    }
}

@Composable
private fun BoxScope.Message(look: ViewerLook, name: String, line: String) {
    Column(Modifier.align(Alignment.Center).padding(horizontal = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(name, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = look.ink), maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        Spacer(Modifier.height(4.dp))
        Text(line, style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = look.inkSecondary), textAlign = TextAlign.Center)
    }
}

private fun megabytes(bytes: Long): String =
    if (bytes < 1024 * 1024) "${(bytes / 1024).coerceAtLeast(1)} KB" else String.format(Locale.US, "%.1f MB", bytes / 1048576.0)

internal fun File.readTextOrNull(limit: Long = 2L * 1024 * 1024): String? =
    runCatching { if (length() > limit) null else readText() }.getOrNull()
