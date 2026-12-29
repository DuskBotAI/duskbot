package bot.dusk.mobile.ui.composer

import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.buildAnnotatedString
import android.provider.Settings
import android.content.Intent
import android.Manifest
import android.content.ContentValues
import android.net.Uri
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.core.data.AttachmentRef
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.LightDuskColors
import bot.dusk.mobile.ui.theme.BotFill
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.DuskHaptics
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.shape.CornerSize
import androidx.compose.material3.DropdownMenuPopup
import androidx.compose.material3.DropdownMenuGroup
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.runtime.key
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.unit.DpOffset
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass

/** A picked photo or file on its way into the next message. */
@Immutable
data class ComposerAttachment(
    val id: String,
    val name: String,
    val mime: String?,
    val thumb: ImageBitmap?,
    val state: State,
    val ref: AttachmentRef? = null,
) {
    enum class State { Reading, Uploading, Done, Failed }
}

@Immutable
data class ReplyTarget(val messageId: String, val name: String, val preview: String)

/** Owner rule: the composer never shows Stop. The flag stays so the button kind exists, off. */
const val COMPOSER_STOP_ENABLED = false

/**
 * The chat's composer (design-spec 2.8): one glass capsule floating over the transcript, 44 tall on one line and growing
 * to 5, `[+] [field] [actions]` with 28 discs centred in 44 hit areas that set the capsule's height. Return adds a line;
 * Send is the bot's fill and pops in once there is something to send.
 */
@Composable
fun Composer(
    state: TextFieldState,
    focusRequester: FocusRequester,
    botName: String,
    fill: BotFill,
    attachments: List<ComposerAttachment>,
    replyTo: ReplyTarget?,
    haptics: DuskHaptics,
    onSend: () -> Unit,
    onAdd: (List<Uri>, Boolean) -> Unit,
    onRemove: (String) -> Unit,
    onRetry: (String) -> Unit,
    onCancelReply: () -> Unit,
    onVoice: (() -> Unit)?,
    modifier: Modifier = Modifier,
    onFieldPlaced: ((LayoutCoordinates) -> Unit)? = null,
    fieldAlpha: () -> Float = { 1f },
) {
    val c = chatColors
    val context = LocalContext.current
    val dictation = remember { Dictation(context) }
    // the microphone never outlives the composer, and stops when the app leaves the screen (the words heard so far stay)
    androidx.compose.runtime.DisposableEffect(dictation) { onDispose { dictation.discard() } }
    androidx.lifecycle.compose.LifecycleEventEffect(androidx.lifecycle.Lifecycle.Event.ON_STOP) { dictation.keep() }
    var dictationBase by remember { mutableStateOf("") }
    var menu by remember { mutableStateOf(false) }
    // the photo's file outlives the camera app reclaiming this activity (rotation, low memory)
    var cameraUri by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf<Uri?>(null) }

    val photos = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(10)) { uris -> if (uris.isNotEmpty()) onAdd(uris, false) }
    val files = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris -> if (uris.isNotEmpty()) onAdd(uris, false) }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val uri = cameraUri ?: return@rememberLauncherForActivityResult
        cameraUri = null
        if (ok) onAdd(listOf(uri), true) else try { context.contentResolver.delete(uri, null, null) } catch (_: Exception) {}
    }
    val speechScreen = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val words = result.data?.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        if (!words.isNullOrBlank()) state.setTextAndPlaceCursorAtEnd(join(state.text.toString(), words))
    }
    fun startDictation() {
        dictationBase = state.text.toString()
        dictation.start { final -> state.setTextAndPlaceCursorAtEnd(join(dictationBase, final)) }
    }
    // Android stops asking after two refusals, so a refused microphone says so and where to turn it on
    var micOff by remember { mutableStateOf(false) }
    val micPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> micOff = !ok; if (ok) startDictation() }

    // live words fill the field while listening
    LaunchedEffect(dictation) {
        snapshotFlow { dictation.heard }.collect { heard ->
            if (dictation.phase != Dictation.Phase.Idle && heard.isNotEmpty()) state.setTextAndPlaceCursorAtEnd(join(dictationBase, heard))
        }
    }

    val dictating = dictation.phase == Dictation.Phase.Listening || dictation.phase == Dictation.Phase.Transcribing
    val uploading = attachments.any { it.state == ComposerAttachment.State.Reading || it.state == ComposerAttachment.State.Uploading }
    val hasText = state.text.isNotBlank()
    val canSend = (hasText || attachments.any { it.state == ComposerAttachment.State.Done }) && attachments.none { it.state != ComposerAttachment.State.Done }
    val showSend = hasText || attachments.isNotEmpty()
    val placeholder = when {
        uploading -> "Attaching files…"
        dictation.phase == Dictation.Phase.Listening -> "Listening…"
        dictation.phase == Dictation.Phase.Transcribing -> "Transcribing…"
        replyTo != null -> "Reply…"
        else -> "Ask $botName"
    }

    Column(
        modifier
            .dropShadow(RoundedCornerShape(ChatDims.composerRadius), Shadow(radius = 10.dp, spread = (-6).dp, offset = DpOffset(0.dp, 2.dp), color = (if (c.dark) DarkDuskColors else LightDuskColors).floatShadow, alpha = if (c.dark) 0.4f else 0.14f))
            .duskGlass(DuskGlassStyle.Composer, RoundedCornerShape(ChatDims.composerRadius))
            .animateContentSize(tween(220, easing = ChatMotion.easeOut)),
    ) {
        if (replyTo != null) {
            Row(
                Modifier.fillMaxWidth().padding(start = 8.dp, top = 8.dp, end = 8.dp).clip(RoundedCornerShape(16.dp)).background(c.ink.copy(alpha = 0.06f)).padding(start = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(painterResource(R.drawable.chat_reply), contentDescription = null, tint = c.inkSecondary, modifier = Modifier.size(15.dp))
                Column(Modifier.weight(1f).padding(start = 8.dp, top = 6.dp, bottom = 6.dp)) {
                    Text("Replying to ${replyTo.name}", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 20.sp, color = c.inkSecondary))
                    Text(replyTo.preview, style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Disc(R.drawable.composer_close, "Cancel reply", tint = c.inkSecondary, iconSize = 16.dp, onClick = onCancelReply)
            }
        }
        if (attachments.isNotEmpty()) {
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(start = 12.dp, top = 12.dp, end = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                attachments.forEach { a -> key(a.id) { AttachmentTile(a, onRemove = { onRemove(a.id) }, onRetry = { onRetry(a.id) }) } }
            }
            if (attachments.size > 1) {
                Text("${attachments.size} attachments", style = ChatBase.copy(fontSize = 11.sp, lineHeight = 14.sp, color = c.inkTertiary), modifier = Modifier.padding(start = 14.dp, top = 2.dp))
            }
        }
        Row(verticalAlignment = Alignment.Bottom) {
            Box {
                PlusKey(
                    dictating = dictating,
                    haptics = haptics,
                    onTap = { menu = true; haptics.play(Haptic.Light) },
                    onDiscard = {
                        dictation.discard()
                        state.setTextAndPlaceCursorAtEnd(dictationBase)
                        haptics.play(Haptic.Light)
                    },
                    onPicker = { photos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                )
                AddMenu(
                    open = menu,
                    onDismiss = { menu = false },
                    onPhotos = { photos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                    onCamera = {
                        val values = ContentValues().apply {
                            put(MediaStore.MediaColumns.DISPLAY_NAME, "dusk-bot-${System.currentTimeMillis()}.jpg")
                            put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg")
                            put(MediaStore.MediaColumns.IS_PENDING, 1)
                        }
                        val uri = runCatching { context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) }.getOrNull()
                        if (uri != null) { cameraUri = uri; try { camera.launch(uri) } catch (_: Exception) {} }
                    },
                    onFiles = { files.launch(arrayOf("*/*")) },
                )
            }
            Box(Modifier.weight(1f).heightIn(min = ChatDims.touch), contentAlignment = Alignment.CenterStart) {
                BasicTextField(
                    state = state,
                    lineLimits = TextFieldLineLimits.MultiLine(1, 5),
                    // focus that arrives on its own (a large screen moving focus into a newly opened chat) must not
                    // raise the keyboard; a tap on the field and Reply still bring it up
                    keyboardOptions = KeyboardOptions(showKeyboardOnFocus = false),
                    textStyle = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = c.ink),
                    cursorBrush = SolidColor(c.ink),
                    modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp)
                        .then(if (onFieldPlaced != null) Modifier.onGloballyPositioned(onFieldPlaced) else Modifier)
                        .graphicsLayer { alpha = fieldAlpha() }
                        .focusRequester(focusRequester).semantics { contentDescription = placeholder },
                    decorator = { field ->
                        Box {
                            if (state.text.isEmpty()) {
                                Text(placeholder, style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = c.ink.copy(alpha = if (c.dark) ChatDims.PLACEHOLDER_DARK else ChatDims.PLACEHOLDER_LIGHT)), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            field()
                        }
                    },
                )
            }
            if (dictating) {
                VoiceStrip(dictation, Modifier.padding(bottom = 12.dp, end = 2.dp))
                Disc(R.drawable.composer_check, "Stop dictation", tint = fill.onFill, background = fill.fill, iconSize = 16.dp) {
                    dictation.keep()
                    haptics.play(Haptic.Light)
                }
            } else {
                Disc(R.drawable.composer_mic, "Start dictation", tint = c.inkTertiary, background = c.ink.copy(alpha = if (c.dark) 0.04f else 0.06f), iconSize = 18.dp) {
                    haptics.play(Haptic.Light)
                    when {
                        !dictation.declared || !dictation.available -> try { speechScreen.launch(Dictation.intent()) } catch (_: Exception) {}
                        dictation.granted -> startDictation()
                        else -> micPermission.launch(Manifest.permission.RECORD_AUDIO)
                    }
                }
                if (onVoice != null && !showSend) {
                    Disc(R.drawable.composer_wave, "Call $botName", tint = c.inkTertiary, background = c.ink.copy(alpha = if (c.dark) 0.04f else 0.06f), iconSize = 18.dp, onClick = onVoice)
                }
                AnimatedVisibility(
                    visible = showSend,
                    enter = scaleIn(tween(200, easing = ChatMotion.easeOut), initialScale = 0.6f) + fadeIn(tween(160, easing = ChatMotion.easeOut)),
                    exit = scaleOut(tween(130, easing = ChatMotion.easeOut), targetScale = 0.6f) + fadeOut(tween(130)),
                ) {
                    SendButton(canSend, fill, onSend)
                }
            }
        }
        if (micOff) {
            LaunchedEffect(Unit) { delay(6000); micOff = false }
            Text(
                buildAnnotatedString { append("The microphone is off. "); withStyle(SpanStyle(color = c.ink, fontWeight = FontWeight.Medium)) { append("Open settings") } },
                style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = c.inkSecondary),
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }.clickable(role = Role.Button) {
                    micOff = false
                    context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }.heightIn(min = ChatDims.touch).padding(start = 44.dp, end = 16.dp, top = 4.dp, bottom = 12.dp),
            )
        }
        if (dictation.phase == Dictation.Phase.Failed) {
            LaunchedEffect(Unit) { delay(4000); dictation.reset() }
            Text("Voice input isn't available", style = ChatBase.copy(fontSize = 12.sp, lineHeight = 16.sp, color = c.inkSecondary), modifier = Modifier.padding(start = 44.dp, top = 2.dp))
        }
    }
}

private fun join(base: String, words: String): String = when {
    base.isBlank() -> words
    base.endsWith(" ") || base.endsWith("\n") -> base + words
    else -> "$base $words"
}

/** A 28 disc centred in its 44 hit area; solid discs press in to .9. */
@Composable
private fun Disc(
    icon: Int,
    label: String,
    tint: Color,
    background: Color = Color.Transparent,
    iconSize: Dp = 20.dp,
    enabled: Boolean = true,
    pressScale: Float = 0.92f,
    onClick: () -> Unit,
) {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val scale = remember { Animatable(1f) }
    LaunchedEffect(pressed) {
        if (pressed) scale.animateTo(pressScale, tween(110, easing = ChatMotion.easeOut)) else scale.animateTo(1f, ChatMotion.release())
    }
    Box(
        Modifier
            .size(ChatDims.touch)
            .clickable(source, indication = null, enabled = enabled, role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.size(ChatDims.disc).graphicsLayer { scaleX = scale.value; scaleY = scale.value }.clip(CircleShape).background(background),
            contentAlignment = Alignment.Center,
        ) {
            Icon(painterResource(icon), contentDescription = null, tint = tint, modifier = Modifier.size(iconSize))
        }
    }
}

/** "Add": one expressive menu group above the plus. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun AddMenu(open: Boolean, onDismiss: () -> Unit, onPhotos: () -> Unit, onCamera: () -> Unit, onFiles: () -> Unit) {
    val c = chatColors
    DropdownMenuPopup(expanded = open, onDismissRequest = onDismiss) {
        val items = listOf(
            Triple("Photo library", R.drawable.composer_photo, onPhotos),
            Triple("Take photo", R.drawable.composer_camera, onCamera),
            Triple("Files", R.drawable.composer_file, onFiles),
        )
        val colors = MenuDefaults.itemColors(textColor = c.ink, leadingIconColor = c.inkSecondary)
        DropdownMenuGroup(shapes = MenuDefaults.groupShape(0, 1), containerColor = c.menu) {
            items.forEachIndexed { i, (label, icon, run) ->
                DropdownMenuItem(
                    text = { Text(label, style = ChatBase.copy(fontSize = 16.sp, lineHeight = 22.sp)) },
                    shape = when (i) { 0 -> MenuDefaults.leadingItemShape; items.lastIndex -> MenuDefaults.trailingItemShape; else -> MenuDefaults.middleItemShape },
                    leadingIcon = { Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(20.dp)) },
                    colors = colors,
                    onClick = { onDismiss(); run() },
                )
            }
        }
    }
}

/**
 * Send: a 28 disc in the bot's fill. It pops in from .6 as a rounded square and its corners open to a circle on the
 * shape spring; while an upload holds it back it stays a grey square, and a press pulls the corners in and the disc to .9.
 */
@Composable
private fun SendButton(enabled: Boolean, fill: BotFill, onSend: () -> Unit) {
    val c = chatColors
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val corner = remember { Animatable(SQUARE) }
    val scale = remember { Animatable(1f) }
    val target = when { pressed -> PRESSED; enabled -> 50f; else -> SQUARE }
    LaunchedEffect(target) { corner.animateTo(target, ChatMotion.kc(420f, 30f, 0.5f)) }
    LaunchedEffect(pressed) {
        if (pressed) scale.animateTo(0.9f, tween(110, easing = ChatMotion.easeOut)) else scale.animateTo(1f, ChatMotion.release())
    }
    val ground by animateColorAsState(if (enabled) fill.fill else c.ink.copy(alpha = 0.08f), tween(220, easing = ChatMotion.easeOut), label = "sendGround")
    val ink by animateColorAsState(if (enabled) fill.onFill else c.inkTertiary, tween(220, easing = ChatMotion.easeOut), label = "sendInk")
    Box(
        Modifier
            .size(ChatDims.touch)
            .clickable(source, indication = null, enabled = enabled, role = Role.Button, onClickLabel = "Send message", onClick = onSend)
            .semantics { contentDescription = "Send message" },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier
                .size(ChatDims.disc)
                .graphicsLayer {
                    scaleX = scale.value; scaleY = scale.value
                    shape = RoundedCornerShape(CornerSize(corner.value))
                    clip = true
                }
                .drawBehind { drawRect(ground) },
            contentAlignment = Alignment.Center,
        ) { Icon(painterResource(R.drawable.composer_send), contentDescription = null, tint = ink, modifier = Modifier.size(16.dp)) }
    }
}

private const val SQUARE = 30f
private const val PRESSED = 34f

/** A 56 tile: the picture, or a file glyph and its extension; a remove disc at the top end, retry centred on failure. */
@Composable
private fun AttachmentTile(a: ComposerAttachment, onRemove: () -> Unit, onRetry: () -> Unit) {
    val c = chatColors
    // a new tile settles in from .9 on the settle spring
    val arrive = remember { Animatable(0f) }
    LaunchedEffect(Unit) { arrive.animateTo(1f, ChatMotion.settle()) }
    Box(Modifier.size(ChatDims.tile + 6.dp).graphicsLayer {
        val p = arrive.value
        alpha = p.coerceIn(0f, 1f)
        scaleX = 0.9f + 0.1f * p; scaleY = scaleX
    }) {
        Box(
            Modifier
                .padding(top = 6.dp, end = 6.dp)
                .size(ChatDims.tile)
                .clip(RoundedCornerShape(ChatDims.tileRadius))
                .background(c.ink.copy(alpha = 0.06f))
                .border(0.5.dp, c.ink.copy(alpha = 0.12f), RoundedCornerShape(ChatDims.tileRadius)),
            contentAlignment = Alignment.Center,
        ) {
            // while it reads, the tile stays empty under its progress ring
            if (a.state == ComposerAttachment.State.Reading) {
                // empty while it reads: the progress ring below is all it shows
            } else if (a.thumb != null) {
                Image(a.thumb, contentDescription = a.name, contentScale = ContentScale.Crop, modifier = Modifier.size(ChatDims.tile))
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(painterResource(R.drawable.composer_doc), contentDescription = null, tint = c.inkSecondary, modifier = Modifier.size(20.dp))
                    Text(
                        a.name.substringAfterLast('.', "").take(4).lowercase().ifEmpty { "file" },
                        style = ChatBase.copy(fontSize = 11.sp, lineHeight = 14.sp, color = c.inkSecondary),
                    )
                }
            }
            when (a.state) {
                ComposerAttachment.State.Reading, ComposerAttachment.State.Uploading -> Box(
                    Modifier.size(ChatDims.tile).background(Color.Black.copy(alpha = 0.28f)),
                    contentAlignment = Alignment.Center,
                ) { WorkingDots(Color.White) }
                ComposerAttachment.State.Failed -> Box(
                    Modifier.size(28.dp).clip(CircleShape).background(c.ink).clickable(role = Role.Button, onClickLabel = "Retry ${a.name}", onClick = onRetry)
                        .semantics { contentDescription = "Upload failed. Retry ${a.name}" },
                    contentAlignment = Alignment.Center,
                ) { Icon(painterResource(R.drawable.chat_refresh), contentDescription = null, tint = c.app, modifier = Modifier.size(16.dp)) }
                ComposerAttachment.State.Done -> Unit
            }
        }
        Box(
            Modifier
                .align(Alignment.TopEnd)
                .offset(x = 4.dp, y = (-4).dp)
                .size(28.dp)
                .clickable(role = Role.Button, onClickLabel = "Remove ${a.name}", onClick = onRemove)
                .semantics { contentDescription = "Remove ${a.name}" },
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.size(20.dp).clip(CircleShape).background(c.ink), contentAlignment = Alignment.Center) {
                Icon(painterResource(R.drawable.composer_close), contentDescription = null, tint = c.app, modifier = Modifier.size(12.dp))
            }
        }
    }
}

/** Three 4px dots, gap 4, pulsing 1.6s staggered 0 / 200 / 400ms. */
@Composable
fun WorkingDots(color: Color) {
    val phase = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        while (isActive) { phase.snapTo(0f); phase.animateTo(1f, tween(1600, easing = androidx.compose.animation.core.LinearEasing)) }
    }
    Canvas(Modifier.size(20.dp, 4.dp)) {
        val r = 2.dp.toPx()
        for (i in 0 until 3) {
            val t = (phase.value * 1600f - i * 200f).mod(1600f)
            val on = t < 800f
            drawCircle(color.copy(alpha = if (on) 1f else 0.4f), r, Offset(r + i * (r * 2 + 4.dp.toPx()), size.height / 2))
        }
    }
}

/** 48 by 20: a 2px bar every 60ms at the current level, ink 70%. */
@Composable
private fun VoiceStrip(dictation: Dictation, modifier: Modifier = Modifier) {
    val c = chatColors
    val bars = remember { ArrayDeque<Float>() }
    var tick by remember { mutableStateOf(0) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) {
        scope.launch {
            while (isActive) {
                bars.addLast(dictation.level)
                while (bars.size > 12) bars.removeFirst()
                tick++
                delay(60)
            }
        }
    }
    Canvas(modifier.size(48.dp, 20.dp).semantics { contentDescription = if (dictation.phase == Dictation.Phase.Listening) "Listening" else "Transcribing" }) {
        @Suppress("UNUSED_EXPRESSION") tick
        val w = 2.dp.toPx()
        val step = 4.dp.toPx()
        bars.forEachIndexed { i, level ->
            val h = (size.height * (0.12f + 0.88f * level)).coerceAtLeast(w)
            val x = size.width - (bars.size - i) * step
            drawRoundRect(c.ink.copy(alpha = 0.7f), Offset(x, (size.height - h) / 2), Size(w, h), CornerRadius(w / 2))
        }
    }
}
