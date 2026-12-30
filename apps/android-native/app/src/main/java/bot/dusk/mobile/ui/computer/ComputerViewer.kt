package bot.dusk.mobile.ui.computer

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.res.Configuration
import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.MutableIntState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.model.WireBot
import bot.dusk.core.screens.Controller
import bot.dusk.core.screens.Extent
import bot.dusk.core.screens.PadFeedback
import bot.dusk.core.screens.PadOutput
import bot.dusk.core.screens.ScreenGeometry
import bot.dusk.core.screens.ScreenPad
import bot.dusk.core.screens.TypingDiff
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.sheets.DuskSheetSize
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.LocalDuskColors
import bot.dusk.mobile.ui.theme.botFill
import dev.chrisbanes.haze.hazeSource
import dev.chrisbanes.haze.rememberHazeState
import kotlinx.coroutines.Job
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Whether a bot's chat offers its computer key: it has a browser or a whole desktop, and its computer is not switched off. */
fun WireBot.hasComputer(): Boolean = (browser != false || hasDesktop()) && computer != "off"

/** Whether the bot may run on a whole desktop the phone can watch: its VPS or its Local VM. */
fun WireBot.hasDesktop(): Boolean = computer == "cloud" || computer == "vm" || computer == "auto"

/** What the viewer draws and drives: the bot's browser or its whole desktop. */
internal interface RemoteScreen {
    val pad: ScreenPad
    /** Bumped whenever the pad's view or cursor moves: read while drawing, so only the canvas redraws. */
    val moved: MutableIntState
    val picture: ImageBitmap?
    val painted: Boolean
    val gone: Boolean
    val alert: String?
    val toast: String?
    val controller: Controller
    /** Whether the control key says Take control rather than I'm done. */
    val offersTake: Boolean get() = controller != Controller.You && controller != Controller.Unclaimed
    val trackpad: Boolean
    val finishing: Boolean
    val goneText: String
    val waitingText: String
    var clipboardOut: ((String) -> Unit)?
    fun apply(out: PadOutput): PadOutput
    fun useTrackpad(on: Boolean)
    fun recenter()
    fun type(text: String)
    fun backspace()
    fun enter()
    fun takeControl()
    fun reconnect()
    fun dismissAlert()
    fun say(message: String)
    fun copyFromRemote()
    fun handBack(then: () -> Unit)
}

private class BrowserScreen(val session: ComputerSession) : RemoteScreen {
    override val pad get() = session.pad
    override val moved get() = session.moved
    override val picture get() = session.picture
    override val painted get() = session.painted
    override val gone get() = session.gone
    override val alert get() = session.alert
    override val toast get() = session.toast
    override val controller get() = session.controller
    override val trackpad get() = session.trackpad
    override val finishing get() = session.finishing
    override val goneText get() = "Browser disconnected"
    override val waitingText get() = "Connecting…"
    override var clipboardOut: ((String) -> Unit)?
        get() = session.clipboardOut
        set(value) { session.clipboardOut = value }
    override fun apply(out: PadOutput) = session.apply(out)
    override fun useTrackpad(on: Boolean) = session.useTrackpad(on)
    override fun recenter() = session.recenter()
    override fun type(text: String) = session.type(text)
    override fun backspace() = session.backspace()
    override fun enter() = session.enter()
    override fun takeControl() = session.takeControl()
    override fun reconnect() = session.reconnect()
    override fun dismissAlert() = session.dismissAlert()
    override fun say(message: String) = session.say(message)
    override fun copyFromRemote() = session.copyFromRemote()
    override fun handBack(then: () -> Unit) = session.handBack(then)
}

private val Label = ChatBase.copy(color = Color.White)

/**
 * A bot's browser, or its whole desktop, full screen on black (design-spec 2.17): watch it, take it over with a direct
 * touch or a trackpad pointer, type, copy and paste, and hand it back. Opening takes control; I'm done and Back hand
 * it back to the bot. A bot with a desktop switches between the two from the ••• menu.
 */
@Composable
fun ComputerViewer(dusk: Dusk, bot: WireBot, onClose: () -> Unit) {
    val density = LocalDensity.current.density
    val session = viewModel(key = "computer:${bot.id}") { ComputerSession(dusk, bot.id, density) }
    val desktop = if (bot.hasDesktop()) viewModel(key = "desktop:${bot.id}:${bot.threadId}") { DesktopSession(dusk, bot.id, bot.threadId, bot.computer, density) } else null
    val browser = remember(session) { BrowserScreen(session) }
    var whole by rememberSaveable(bot.id) { mutableStateOf(desktop != null && bot.browser == false) }
    val screen: RemoteScreen = if (whole && desktop != null) desktop else browser
    val context = LocalContext.current
    DisposableEffect(screen) {
        screen.clipboardOut = { text ->
            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("dusk bot", text))
            screen.say("Copied to phone")
        }
        if (screen is DesktopSession) screen.open() else session.open()
        onDispose { screen.clipboardOut = null }
    }
    // the whole computer is not watched or held from the background
    if (desktop != null) LifecycleStartEffect(desktop) {
        desktop.resume()
        onStopOrDispose { desktop.pause() }
    }
    val leave = { screen.handBack(onClose) }
    // switching hands the one being left back first, so the bot is never held twice
    val switch: ((Boolean) -> Unit)? = if (desktop != null && bot.browser != false) { next -> if (next != whole) screen.handBack { whole = next } } else null
    Dialog(onDismissRequest = leave, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        CompositionLocalProvider(LocalDuskColors provides DarkDuskColors) {
            BackHandler(onBack = leave)
            Viewer(screen, session.takeIf { screen === browser }, bot, switch, leave)
        }
    }
}

@Composable
private fun Viewer(session: RemoteScreen, browser: ComputerSession?, bot: WireBot, switch: ((Boolean) -> Unit)?, leave: () -> Unit) {
    val landscape = LocalConfiguration.current.orientation == Configuration.ORIENTATION_LANDSCAPE
    val haze = rememberHazeState()
    val haptics = DuskTheme.haptics
    val context = LocalContext.current
    var help by remember { mutableStateOf(false) }
    var askUrl by remember { mutableStateOf(false) }
    val keyboard = remember { FocusRequester() }
    var typing by remember { mutableStateOf(false) }
    val ime = LocalSoftwareKeyboardController.current

    val toggleKeyboard: () -> Unit = {
        haptics.play(Haptic.Light)
        if (typing) { ime?.hide(); typing = false } else { keyboard.requestFocus(); ime?.show() }
    }
    val paste: () -> Unit = {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val text = cm.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(context)?.toString().orEmpty()
        if (text.isEmpty()) { haptics.play(Haptic.Error); session.say("Nothing on your clipboard") } else {
            session.type(text); haptics.play(Haptic.Success); session.say("Pasted")
        }
    }

    // the keys only overlap the picture in landscape; in portrait they sit on black bars and need no blur
    CompositionLocalProvider(LocalTakeoverHaze provides haze.takeIf { landscape }) {
        Box(Modifier.fillMaxSize().background(Color.Black).semantics { contentDescription = if (browser != null) "${bot.name}’s browser" else "${bot.name}’s computer" }) {
            val frame: @Composable (Modifier) -> Unit = { m ->
                Frame(session, if (landscape) m.hazeSource(haze) else m)
            }
            val control: @Composable (Boolean) -> Unit = { compact -> ControlCapsule(session, compact, leave) }
            val menus = Menus(session, browser, switch, onUrl = { askUrl = true }, onPaste = paste)
            if (landscape) {
                frame(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.ime))
                Row(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    GlassKey(R.drawable.computer_chevron_left, "Back", iconSize = 22.dp) { haptics.play(Haptic.Light); leave() }
                    Column(Modifier.fillMaxHeight(), horizontalAlignment = Alignment.End) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            GlassKey(R.drawable.computer_help, "Using the computer") { haptics.play(Haptic.Light); help = true }
                            menus.More()
                            menus.Clipboard()
                            GlassKey(R.drawable.computer_keyboard, "Keyboard", iconSize = 19.dp, onClick = toggleKeyboard)
                        }
                        Spacer(Modifier.weight(1f))
                        control(true)
                    }
                }
            } else {
                Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.statusBars.union(WindowInsets.navigationBars).union(WindowInsets.ime))) {
                    Box(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 6.dp, bottom = 8.dp)) {
                        GlassKey(R.drawable.computer_chevron_left, "Back", Modifier.align(Alignment.CenterStart), iconSize = 22.dp) { haptics.play(Haptic.Light); leave() }
                        Identity(bot, Modifier.align(Alignment.Center).padding(horizontal = 112.dp))
                        Row(Modifier.align(Alignment.CenterEnd), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            GlassKey(R.drawable.computer_help, "Using the computer") { haptics.play(Haptic.Light); help = true }
                            menus.More()
                        }
                    }
                    frame(Modifier.fillMaxWidth().weight(1f))
                    Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        menus.Clipboard()
                        Spacer(Modifier.weight(1f))
                        control(false)
                        Spacer(Modifier.size(10.dp))
                        GlassKey(R.drawable.computer_keyboard, "Keyboard", iconSize = 19.dp, onClick = toggleKeyboard)
                    }
                }
            }
            HiddenKeyboard(session, keyboard) { typing = it }
        }
    }
    if (help) HelpSheet { help = false }
    if (askUrl && browser != null) UrlDialog(browser.url, onOpen = { browser.navigate(it); askUrl = false }, onDismiss = { askUrl = false })
}

@Composable
private fun Identity(bot: WireBot, modifier: Modifier) {
    val fill = botFill(bot.color, true)
    Row(modifier.height(DuskSize.touch), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
        Mascot(bot.mascotBody, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(24.dp))
        Spacer(Modifier.size(8.dp))
        Text(bot.name, style = Label.copy(fontSize = 17.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.015).em), maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** The remote picture, the cursor and every touch, all through the pad's one geometry. */
@Composable
private fun Frame(session: RemoteScreen, modifier: Modifier) {
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val pad = session.pad
    val cursorPath = remember { arrowPath() }
    var hold by remember { mutableStateOf<Job?>(null) }
    fun feel(out: PadOutput) {
        when (session.apply(out).feedback) {
            PadFeedback.Light -> haptics.play(Haptic.Light)
            PadFeedback.Medium -> haptics.play(Haptic.Medium)
            null -> {}
        }
        hold?.cancel()
        pad.holdDueAt()?.let { due ->
            hold = scope.launch {
                delay((due - SystemClock.uptimeMillis()).coerceAtLeast(0))
                feel(pad.hold(SystemClock.uptimeMillis()))
            }
        }
    }
    Box(
        modifier
            .onSizeChanged { pad.setFrame(Extent(it.width.toFloat(), it.height.toFloat())); session.moved.intValue++ }
            .semantics { contentDescription = "page" }
            .pointerInput(pad) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        for (change in event.changes) {
                            val id = change.id.value.toInt()
                            when {
                                change.pressed && !change.previousPressed -> feel(pad.down(id, change.position.x, change.position.y, change.uptimeMillis))
                                !change.pressed && change.previousPressed -> {
                                    if (event.type == PointerEventType.Exit) feel(pad.cancel()) else feel(pad.up(id, change.uptimeMillis))
                                }
                                change.pressed -> {
                                    for (h in change.historical) feel(pad.move(id, h.position.x, h.position.y, h.uptimeMillis))
                                    feel(pad.move(id, change.position.x, change.position.y, change.uptimeMillis))
                                }
                            }
                            change.consume()
                        }
                    }
                }
            },
    ) {
        Canvas(Modifier.fillMaxSize()) {
            session.moved.intValue
            val image = session.picture ?: return@Canvas
            val fit = pad.fit
            val view = pad.view
            clipRect {
                withTransform({
                    translate(view.x, view.y)
                    scale(view.scale, view.scale, Offset.Zero)
                    translate(fit.left, fit.top)
                    scale(fit.width / image.width, fit.height / image.height, Offset.Zero)
                }) {
                    drawImage(image, srcOffset = IntOffset.Zero, srcSize = IntSize(image.width, image.height), filterQuality = FilterQuality.Medium)
                }
                val cursor = pad.cursor
                if (session.trackpad && cursor != null) {
                    val at = ScreenGeometry.toScreen(cursor.x, cursor.y, fit, view)
                    val k = 24.dp.toPx() / 21f
                    translate(at.x - k, at.y - k) {
                        withTransform({ scale(k, k, Offset.Zero) }) {
                            translate(0.6f, 0.9f) { drawPath(cursorPath, Color.Black.copy(alpha = 0.3f)) }
                            drawPath(cursorPath, Color(0xFFFAFAFA), style = Stroke(width = 1.6f * 2, join = StrokeJoin.Round))
                            drawPath(cursorPath, Color(0xFF141414))
                        }
                    }
                }
            }
        }
        States(session)
    }
}

private fun arrowPath() = Path().apply {
    moveTo(1f, 1f); lineTo(1f, 16.5f); lineTo(4.7f, 13f); lineTo(7.3f, 19f); lineTo(9.6f, 18f); lineTo(7f, 12.2f); lineTo(12f, 12.2f); close()
}

@Composable
private fun BoxScope.States(session: RemoteScreen) {
    if (session.gone) {
        Column(Modifier.align(Alignment.Center).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(session.alert ?: session.goneText, style = Label.copy(fontSize = 15.sp, lineHeight = 20.sp, color = Color.White.copy(alpha = 0.7f)), textAlign = TextAlign.Center, modifier = Modifier.widthIn(max = 280.dp))
            val interaction = remember { MutableInteractionSource() }
            Box(
                Modifier.takeoverPress(interaction).height(DuskSize.touch).takeoverGlass(CircleShape)
                    .clickable(interactionSource = interaction, indication = null, role = Role.Button) { session.reconnect() }.padding(horizontal = 20.dp),
                contentAlignment = Alignment.Center,
            ) { Text("Reconnect", style = Label.copy(fontSize = 15.sp, fontWeight = FontWeight.Medium)) }
        }
        return
    }
    if (!session.painted) {
        Column(Modifier.fillMaxSize().background(Color.Black).semantics { liveRegion = LiveRegionMode.Polite }, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            CircularProgressIndicator(Modifier.size(24.dp), color = Color.White, strokeWidth = 2.5.dp)
            Spacer(Modifier.size(12.dp))
            Text(session.waitingText, style = Label.copy(fontSize = 15.sp, lineHeight = 20.sp, color = Color.White.copy(alpha = 0.85f)))
        }
    }
    val pill = session.alert ?: session.toast
    AnimatedVisibility(
        visible = pill != null,
        enter = fadeIn(tween(200, easing = DuskMotion.easeOut)),
        exit = fadeOut(tween(200)),
        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 12.dp, start = 16.dp, end = 16.dp),
    ) {
        val last = remember { arrayOf("") }
        if (pill != null) last[0] = pill
        Text(
            last[0],
            style = Label.copy(fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.Medium, color = if (session.alert != null) AlertInk else Color.White.copy(alpha = 0.95f)),
            textAlign = TextAlign.Center,
            modifier = Modifier.widthIn(max = 320.dp).takeoverGlass(CircleShape).clickable { session.dismissAlert() }.padding(horizontal = 14.dp, vertical = 6.dp)
                .semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
}

/** Take control while the screen offers it (see [RemoteScreen.offersTake]); otherwise I'm done. */
@Composable
private fun ControlCapsule(session: RemoteScreen, compact: Boolean, leave: () -> Unit) {
    val haptics = DuskTheme.haptics
    val title = if (session.offersTake) "Take control" else "I'm done"
    val interaction = remember { MutableInteractionSource() }
    Box(
        Modifier.takeoverPress(interaction).height(if (compact) 36.dp else DuskSize.touch).takeoverGlass(CircleShape)
            .clickable(interactionSource = interaction, indication = null, role = Role.Button, enabled = !session.finishing) {
                haptics.play(Haptic.Light)
                if (title == "I'm done") leave() else session.takeControl()
            }
            .padding(horizontal = if (compact) 12.dp else 18.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            title,
            style = Label.copy(fontSize = if (compact) 13.sp else 15.sp, lineHeight = if (compact) 18.sp else 20.sp, fontWeight = FontWeight.Medium),
            color = if (session.finishing) Color.White.copy(alpha = 0.55f) else Color.White,
        )
    }
}

private class Menus(
    private val session: RemoteScreen,
    /** The browser's own session while the browser is shown; its toolbar items go with it. */
    private val browser: ComputerSession?,
    /** Switches to the whole computer (true) or the browser; null when the bot has only one of them. */
    private val switch: ((Boolean) -> Unit)?,
    private val onUrl: () -> Unit,
    private val onPaste: () -> Unit,
) {
    @Composable
    fun More() {
        val haptics = DuskTheme.haptics
        var open by remember { mutableStateOf(false) }
        Box {
            GlassKey(R.drawable.computer_more, "More options") { haptics.play(Haptic.Light); open = true }
            TakeoverMenu(open, { open = false }) {
                val switch = switch
                if (switch != null) {
                    Item("Browser", R.drawable.computer_globe, checked = browser != null) { switch(false) }
                    Item("Whole computer", R.drawable.computer_monitor, checked = browser == null) { switch(true) }
                    HorizontalDivider(Modifier.padding(vertical = 4.dp), color = Color.White.copy(alpha = 0.1f))
                }
                Item("Trackpad mode", R.drawable.computer_pointer, checked = session.trackpad) { session.useTrackpad(!session.trackpad) }
                Item("Recenter pointer", R.drawable.computer_recenter, enabled = session.trackpad) { session.recenter() }
                val browser = browser ?: return@TakeoverMenu
                HorizontalDivider(Modifier.padding(vertical = 4.dp), color = Color.White.copy(alpha = 0.1f))
                Item("Reload", R.drawable.computer_reload) { browser.command(cmd("reload")) }
                Item("Back", R.drawable.computer_back) { browser.command(cmd("back")) }
                Item("Forward", R.drawable.computer_forward) { browser.command(cmd("forward")) }
                Item("Go to URL…", R.drawable.computer_globe) { onUrl() }
                Item("New tab", R.drawable.computer_plus) { browser.command(buildJsonObject { put("type", "tab-new"); put("url", START_PAGE) }) }
                if (browser.tabs.size > 1) {
                    HorizontalDivider(Modifier.padding(vertical = 4.dp), color = Color.White.copy(alpha = 0.1f))
                    browser.tabs.forEach { tab ->
                        Item(tab.title.ifBlank { tab.url }, null, checked = tab.active) {
                            browser.command(buildJsonObject { put("type", "tab-select"); put("tabId", tab.tabId) })
                        }
                    }
                }
            }
        }
    }

    @Composable
    fun Clipboard() {
        val haptics = DuskTheme.haptics
        var open by remember { mutableStateOf(false) }
        Box {
            GlassKey(R.drawable.computer_clipboard, "Clipboard", iconSize = 19.dp) { haptics.play(Haptic.Light); open = true }
            TakeoverMenu(open, { open = false }) {
                Item("Paste from phone", R.drawable.computer_clipboard) { onPaste() }
                Item("Copy to phone", R.drawable.computer_copy) { session.copyFromRemote() }
            }
        }
    }

    private fun cmd(type: String) = buildJsonObject { put("type", type) }

    @Composable
    private fun TakeoverMenu(open: Boolean, onClose: () -> Unit, content: @Composable MenuScope.() -> Unit) {
        DropdownMenu(
            expanded = open,
            onDismissRequest = onClose,
            shape = RoundedCornerShape(22.dp),
            containerColor = TakeoverTint,
            modifier = Modifier.widthIn(min = 228.dp, max = 280.dp),
        ) { MenuScope(onClose).content() }
    }

    class MenuScope(val close: () -> Unit)

    @Composable
    private fun MenuScope.Item(label: String, icon: Int?, checked: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
        DropdownMenuItem(
            text = { Text(label, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp), maxLines = 1, overflow = TextOverflow.Ellipsis) },
            leadingIcon = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(16.dp), contentAlignment = Alignment.Center) {
                        if (checked) Icon(painterResource(R.drawable.computer_check), null, modifier = Modifier.size(15.dp))
                    }
                    if (icon != null) { Spacer(Modifier.size(10.dp)); Icon(painterResource(icon), null, modifier = Modifier.size(16.dp)) }
                }
            },
            enabled = enabled,
            colors = MenuDefaults.itemColors(textColor = Color.White, disabledTextColor = Color.White.copy(alpha = 0.4f), leadingIconColor = Color.White, disabledLeadingIconColor = Color.White.copy(alpha = 0.4f)),
            modifier = Modifier.heightIn(min = DuskSize.touch).semantics { if (checked) contentDescription = "$label, on" },
            onClick = { close(); onClick() },
        )
    }
}

/** The phone keyboard's typing goes to the page as it is typed; the field itself never shows. */
@Composable
private fun HiddenKeyboard(session: RemoteScreen, focus: FocusRequester, onTyping: (Boolean) -> Unit) {
    val blank = remember { TextFieldValue(SENTINEL, TextRange(SENTINEL.length)) }
    var value by remember { mutableStateOf(blank) }
    // the field keeps what was typed (resetting it under a typing keyboard races the keyboard); the page gets each change
    var sent by remember { mutableStateOf("") }
    BasicTextField(
        value = value,
        onValueChange = { next ->
            if (!next.text.startsWith(SENTINEL)) {
                repeat(sent.length + SENTINEL.length - next.text.length.coerceAtMost(SENTINEL.length)) { session.backspace() }
                sent = ""
                value = blank
                return@BasicTextField
            }
            val now = next.text.removePrefix(SENTINEL)
            val diff = TypingDiff.of(sent, now)
            repeat(diff.backspaces) { session.backspace() }
            diff.insert.split('\n').forEachIndexed { i, part ->
                if (i > 0) session.enter()
                if (part.isNotEmpty()) session.type(part)
            }
            if (now.contains('\n')) { sent = ""; value = blank } else { sent = now; value = next }
        },
        singleLine = true,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None, autoCorrectEnabled = false, keyboardType = KeyboardType.Text, imeAction = ImeAction.Go),
        keyboardActions = KeyboardActions(onGo = { session.enter() }),
        modifier = Modifier.size(1.dp).focusRequester(focus).onFocusChanged { onTyping(it.isFocused); if (!it.isFocused) { sent = ""; value = blank } }
            .semantics { contentDescription = "Text to type on the page" },
        textStyle = Label.copy(color = Color.Transparent, fontSize = 1.sp),
    )
}

private const val SENTINEL = "  "
private const val START_PAGE = "https://www.google.com/"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HelpSheet(onDismiss: () -> Unit) {
    DuskSheet(onDismiss = onDismiss, size = DuskSheetSize.Full, title = "Using the computer") {
        val c = DuskTheme.colors
        val sections = listOf(
            "Moving around" to listOf(
                "Take control" to "You start out watching. Tap Take control in the bottom bar to click and type. When the bot asks for help, you start in control.",
                "Scroll" to "Drag with two fingers.",
                "Click and drag" to "Tap to click where you tapped. One finger drags.",
                "Right-click" to "Tap with two fingers, or press and hold.",
                "Zoom in" to "Pinch to zoom. Zoomed in, two fingers pan instead of scrolling.",
            ),
            "Typing and the clipboard" to listOf(
                "Type" to "Tap the keyboard button in the bottom bar.",
                "Copy and paste" to "Tap the clipboard button in the bottom bar to copy to your phone or paste from your phone.",
            ),
            "When a pointer is easier" to listOf(
                "Trackpad mode" to "Turn on from the ••• menu. Your finger moves the pointer; tap to click there, press and hold to drag. Recenter pointer if it drifts.",
            ),
            "Handing it back" to listOf(
                "I'm done" to "Tap I'm done when the bot is waiting. Going back leaves it waiting.",
            ),
        )
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
            sections.forEach { (heading, rows) ->
                Text(heading, style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.Medium, color = c.inkSecondary), modifier = Modifier.padding(start = 16.dp, top = 20.dp, bottom = 8.dp))
                Column(Modifier.fillMaxWidth().background(c.menu, RoundedCornerShape(16.dp))) {
                    rows.forEachIndexed { i, (title, body) ->
                        if (i > 0) HorizontalDivider(Modifier.padding(start = 16.dp), color = c.ink.copy(alpha = 0.08f))
                        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(title, style = ChatBase.copy(fontSize = 17.sp, lineHeight = 22.sp, color = c.ink))
                            Text(body, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, color = c.inkSecondary))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun UrlDialog(current: String, onOpen: (String) -> Unit, onDismiss: () -> Unit) {
    var text by remember { mutableStateOf(TextFieldValue(current, TextRange(0, current.length))) }
    var problem by remember { mutableStateOf<String?>(null) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    val submit = {
        val url = resolveAddress(text.text)
        if (url == null) problem = "Enter a web address or something to search for." else onOpen(url)
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = TakeoverTint,
        shape = RoundedCornerShape(22.dp),
        title = { Text("Go to URL…", style = Label.copy(fontSize = 17.sp, fontWeight = FontWeight.SemiBold)) },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it; problem = null },
                label = { Text("Browser address") },
                placeholder = { Text("https://example.com") },
                singleLine = true,
                isError = problem != null,
                supportingText = problem?.let { p -> { Text(p, color = AlertInk) } },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go, autoCorrectEnabled = false),
                keyboardActions = KeyboardActions(onGo = { submit() }),
                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, cursorColor = Color.White, focusedBorderColor = Color.White.copy(alpha = 0.6f), unfocusedBorderColor = Color.White.copy(alpha = 0.25f), focusedLabelColor = Color.White.copy(alpha = 0.8f), unfocusedLabelColor = Color.White.copy(alpha = 0.6f), unfocusedPlaceholderColor = Color.White.copy(alpha = 0.4f), focusedPlaceholderColor = Color.White.copy(alpha = 0.4f)),
                modifier = Modifier.focusRequester(focus),
            )
        },
        confirmButton = { TextButton(onClick = submit) { Text("Open", style = Label.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold)) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", style = Label.copy(fontSize = 15.sp, color = Color.White.copy(alpha = 0.7f))) } },
    )
}

/** What the address field means: a url as typed, a bare host as https, anything else a search. */
internal fun resolveAddress(raw: String): String? {
    val input = raw.trim()
    if (input.isEmpty() || input.any { it.isISOControl() }) return null
    if (Regex("^https?://\\S+$", RegexOption.IGNORE_CASE).matches(input)) return input
    if (!input.contains(' ') && Regex("^[\\w-]+(\\.[\\w-]+)+(:\\d+)?(/\\S*)?$").matches(input)) return "https://$input"
    return "https://www.google.com/search?q=" + java.net.URLEncoder.encode(input, "UTF-8")
}
