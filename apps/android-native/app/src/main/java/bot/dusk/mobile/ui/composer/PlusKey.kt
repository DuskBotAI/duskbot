package bot.dusk.mobile.ui.composer

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Size
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import androidx.core.content.ContextCompat
import bot.dusk.mobile.R
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.unit.DpOffset
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.DuskHaptics
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** A recent photo on this phone and its thumbnail. */
private class Recent(val uri: Uri, val thumb: ImageBitmap)

/**
 * The plus. Tap opens Add (or, while dictating, discards it: the plus turns a quarter of a half turn into an ×).
 * Press and hold shows the four newest photos above it; slide onto one and let go to attach it, or let go elsewhere
 * and tap one. Without access to the photos the hold opens the photo picker instead.
 */
@Composable
internal fun PlusKey(
    dictating: Boolean,
    haptics: DuskHaptics,
    onTap: () -> Unit,
    onDiscard: () -> Unit,
    onAttach: (Uri) -> Unit,
    onPicker: () -> Unit,
) {
    val c = chatColors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val turn = remember { Animatable(0f) }
    val spin = MaterialTheme.motionScheme.fastSpatialSpec<Float>()
    LaunchedEffect(dictating) { turn.animateTo(if (dictating) 45f else 0f, spin) }
    val press = remember { Animatable(1f) }

    var recents by remember { mutableStateOf<List<Recent>?>(null) }
    var hovered by remember { mutableIntStateOf(-1) }
    val thumbBounds = remember { HashMap<Int, Rect>() }
    var plus: LayoutCoordinates? by remember { mutableStateOf(null) }
    val latestDictating by rememberUpdatedState(dictating)

    fun open() {
        scope.launch {
            val found = withContext(Dispatchers.IO) { runCatching { recentPhotos(context, 4) }.getOrDefault(emptyList()) }
            if (found.isEmpty()) onPicker() else { haptics.play(Haptic.Medium); hovered = -1; recents = found }
        }
    }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { granted ->
        if (granted.values.any { it }) open() else onPicker()
    }
    fun hold() {
        if (canReadPhotos(context)) open()
        else if (photoPermissions(context).isEmpty()) onPicker()
        else ask.launch(photoPermissions(context))
    }
    val longPress = LocalViewConfiguration.current.longPressTimeoutMillis

    Box(
        Modifier
            .size(ChatDims.touch)
            .onGloballyPositioned { plus = it }
            .semantics {
                role = Role.Button
                contentDescription = if (dictating) "Discard dictation" else "Add"
                onClick { if (dictating) onDiscard() else onTap(); true }
                if (!dictating) onLongClick("Recent photos") { hold(); true }
            }
            .pointerInput(Unit) {
                awaitEachGesture {
                    val down = awaitFirstDown()
                    scope.launch { press.animateTo(0.92f, tween(110, easing = ChatMotion.easeOut)) }
                    if (latestDictating) {
                        val up = waitForUpOrCancellation()
                        scope.launch { press.animateTo(1f, ChatMotion.release()) }
                        if (up != null) onDiscard()
                        return@awaitEachGesture
                    }
                    val held = withTimeoutOrNull(longPress) {
                        while (true) {
                            val e = awaitPointerEvent()
                            if (e.changes.none { it.pressed }) break
                        }
                    } == null
                    if (!held) {
                        scope.launch { press.animateTo(1f, ChatMotion.release()) }
                        onTap()
                        return@awaitEachGesture
                    }
                    hold()
                    // the finger may slide onto a thumbnail; letting go over one attaches it
                    while (true) {
                        val e = awaitPointerEvent()
                        val change = e.changes.firstOrNull { it.id == down.id } ?: break
                        val origin = plus
                        if (origin != null && origin.isAttached && recents != null) {
                            val onScreen = origin.positionOnScreen() + change.position
                            val over = thumbBounds.entries.firstOrNull { it.value.contains(onScreen) }?.key ?: -1
                            if (over != hovered) { hovered = over; if (over >= 0) haptics.play(Haptic.Selection) }
                        }
                        change.consume()
                        if (!change.pressed) break
                    }
                    scope.launch { press.animateTo(1f, ChatMotion.release()) }
                    val pick = recents?.getOrNull(hovered)
                    if (pick != null) { haptics.play(Haptic.Light); onAttach(pick.uri); recents = null }
                    hovered = -1
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            painterResource(R.drawable.composer_add), contentDescription = null, tint = c.inkSecondary,
            modifier = Modifier.size(22.dp).graphicsLayer { rotationZ = turn.value; scaleX = press.value; scaleY = press.value },
        )
        recents?.let { list ->
            RecentsRow(
                list, hovered,
                onBounds = { i, r -> thumbBounds[i] = r },
                onPick = { uri -> haptics.play(Haptic.Light); onAttach(uri); recents = null },
                onDismiss = { recents = null; thumbBounds.clear() },
            )
        }
    }
}

/** The newest photos in a glass row just above the plus, growing out of it on the spatial spring. */
@Composable
private fun RecentsRow(list: List<Recent>, hovered: Int, onBounds: (Int, Rect) -> Unit, onPick: (Uri) -> Unit, onDismiss: () -> Unit) {
    val grow = remember { Animatable(0f) }
    val spring = MaterialTheme.motionScheme.defaultSpatialSpec<Float>()
    LaunchedEffect(Unit) { grow.animateTo(1f, spring) }
    val gap = with(androidx.compose.ui.platform.LocalDensity.current) { 8.dp.roundToPx() }
    Popup(
        alignment = Alignment.BottomStart,
        offset = IntOffset(0, -(with(androidx.compose.ui.platform.LocalDensity.current) { ChatDims.touch.roundToPx() } + gap)),
        onDismissRequest = onDismiss,
        properties = PopupProperties(focusable = false, dismissOnClickOutside = true),
    ) {
        Row(
            Modifier
                .graphicsLayer {
                    val s = 0.6f + 0.4f * grow.value
                    scaleX = s; scaleY = s
                    alpha = grow.value.coerceIn(0f, 1f)
                    transformOrigin = TransformOrigin(0.1f, 1f)
                }
                // a popup is its own window with nothing of the transcript behind it to blur, so it is a solid menu
                .dropShadow(RoundedCornerShape(20.dp), Shadow(radius = 12.dp, spread = (-4).dp, offset = DpOffset(0.dp, 2.dp), color = Color(0xFF14141C), alpha = if (chatColors.dark) 0.4f else 0.16f))
                .background(chatColors.menu, RoundedCornerShape(20.dp))
                .padding(6.dp)
                .semantics { contentDescription = "Recent photos" },
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            list.forEachIndexed { i, r ->
                val lift = if (i == hovered) 1.08f else 1f
                Image(
                    r.thumb, contentDescription = "Recent photo ${i + 1}", contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(ChatDims.tile)
                        .onGloballyPositioned { onBounds(i, Rect(it.positionOnScreen(), androidx.compose.ui.geometry.Size(it.size.width.toFloat(), it.size.height.toFloat()))) }
                        .graphicsLayer { scaleX = lift; scaleY = lift }
                        .clip(RoundedCornerShape(14.dp))
                        .background(chatColors.ink.copy(alpha = 0.06f))
                        .semantics { role = Role.Button; onClick { onPick(r.uri); true } }
                        .pointerInput(r.uri) { awaitEachGesture { awaitFirstDown(); val up = waitForUpOrCancellation(); if (up != null) onPick(r.uri) } },
                )
            }
        }
    }
}

private fun photoPermissions(context: Context): Array<String> {
    val declared = runCatching {
        context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions.orEmpty().toSet()
    }.getOrDefault(emptySet())
    val wanted = when {
        Build.VERSION.SDK_INT >= 34 -> listOf(Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)
        Build.VERSION.SDK_INT >= 33 -> listOf(Manifest.permission.READ_MEDIA_IMAGES)
        else -> listOf(Manifest.permission.READ_EXTERNAL_STORAGE)
    }
    return wanted.filter { it in declared }.toTypedArray()
}

private fun canReadPhotos(context: Context): Boolean = photoPermissions(context).any {
    ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED
}

/** The [n] newest photos this app may see, newest first, with thumbnails. */
private fun recentPhotos(context: Context, n: Int): List<Recent> {
    if (!canReadPhotos(context)) return emptyList()
    val resolver = context.contentResolver
    val out = ArrayList<Recent>()
    resolver.query(
        MediaStore.Images.Media.EXTERNAL_CONTENT_URI, arrayOf(MediaStore.Images.Media._ID), null, null,
        "${MediaStore.Images.Media.DATE_ADDED} DESC",
    )?.use { cur ->
        while (cur.moveToNext() && out.size < n) {
            val uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cur.getLong(0))
            val thumb = runCatching { resolver.loadThumbnail(uri, Size(240, 240), null).asImageBitmap() }.getOrNull() ?: continue
            out += Recent(uri, thumb)
        }
    }
    return out
}
