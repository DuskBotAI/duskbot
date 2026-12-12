package bot.dusk.mobile.ui.viewers

import androidx.annotation.OptIn
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.media3.common.MediaItem
import androidx.media3.common.util.ExperimentalApi
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.compose.material3.Player
import bot.dusk.mobile.ui.theme.ChatBase
import java.io.File

/**
 * A video or a recording, played from the downloaded file. A video shows its controls on a tap and hides them on the
 * next; a recording keeps them up under its name. Playback pauses when the app leaves the screen.
 */
@OptIn(UnstableApi::class, ExperimentalApi::class)
@Composable
internal fun BoxScope.MediaPlayer(file: File, video: Boolean, name: String, look: ViewerLook) {
    val context = LocalContext.current
    val player = remember(file) {
        ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(android.net.Uri.fromFile(file)))
            prepare()
            playWhenReady = true
        }
    }
    DisposableEffect(player) { onDispose { player.release() } }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { player.pause() }
    var controls by remember { mutableStateOf(!video) }
    Player(
        player = player,
        showControls = controls,
        modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClickLabel = "Show controls") {
                if (video) controls = !controls
            },
    )
    if (!video) {
        Text(
            name,
            style = ChatBase.copy(fontSize = 17.sp, lineHeight = 24.sp, fontWeight = FontWeight.Medium, color = look.ink, textAlign = TextAlign.Center),
            maxLines = 2, overflow = TextOverflow.Ellipsis,
            modifier = Modifier.align(Alignment.Center).padding(horizontal = 40.dp).padding(bottom = 160.dp),
        )
    }
}
