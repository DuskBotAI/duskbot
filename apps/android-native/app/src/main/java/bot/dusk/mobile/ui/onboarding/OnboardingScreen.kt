package bot.dusk.mobile.ui.onboarding

import android.Manifest
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.mutableIntStateOf
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.ui.focus.focusRequester
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.net.DuskJson
import kotlinx.serialization.Serializable
import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.account.AccountFailure
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.account.CloudPicker
import bot.dusk.mobile.ui.account.SignInFlow
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.onboarding.parts.FirstRunScreen
import bot.dusk.mobile.ui.onboarding.parts.LinkLine
import bot.dusk.mobile.ui.onboarding.parts.MascotTrio
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.Problem
import bot.dusk.mobile.ui.onboarding.parts.ProblemLine
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.onboarding.parts.TonalButton
import bot.dusk.mobile.ui.onboarding.parts.TopButton
import bot.dusk.mobile.ui.onboarding.parts.pressScale
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.BotColor
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.GeistMono
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.MascotInk
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One step of first run. The owner's order is locked: Get started, Sign in, the cloud / computer pick, then scan or code. */
@Serializable
sealed interface Step {
    @Serializable data object Welcome : Step
    @Serializable data object SignIn : Step
    /** Sign-in opened by a `duskbot://signin` link, its email filled in. */
    @Serializable data class SignInFor(val email: String) : Step
    @Serializable data object Picker : Step
    @Serializable data object Scanner : Step
    @Serializable data class Code(val paste: Boolean, val afterScan: Boolean = false) : Step
    @Serializable data class Confirm(val link: String) : Step
    @Serializable data class Success(val record: PlaceRecord) : Step
}

/**
 * First run: welcome, sign-in, the place pick, scanning or typing a code, then success. The AI consent follows on Home.
 * [onLinked] runs once a place is linked; linking again from a connection problem uses it to close this flow.
 */
@Composable
fun OnboardingScreen(dusk: Dusk, start: Step = Step.Welcome, onLinked: (() -> Unit)? = null, onClose: (() -> Unit)? = null) =
    FirstRunFlow(dusk, start = start, onLinked = onLinked, onClose = onClose)

/** [onClose], when given, runs for Back or Cancel on the first step: the flow was opened over Home and closes. */
@Composable
internal fun FirstRunFlow(
    dusk: Dusk,
    start: Step,
    startProblem: Problem? = null,
    startCameraDenied: Boolean = false,
    onLinked: (() -> Unit)? = null,
    onClose: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    val keyboard = androidx.compose.ui.platform.LocalSoftwareKeyboardController.current
    val account = remember { AccountStore.get(context) }
    // the steps survive rotation and the process being reclaimed, so turning the phone never drops back to Welcome
    var made by rememberSaveable { mutableIntStateOf(0) }
    val stack = rememberSaveable(saver = StackSaver) { mutableStateListOf(Shown(0, start)) }
    var busy by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf(startProblem) }
    var cameraDenied by rememberSaveable { mutableStateOf(startCameraDenied) }
    val step = stack.last().step
    val reduce = rememberReduceMotion()

    // connecting swaps the root to Home and ends this screen, so it runs on the app's scope, not this one
    fun handOver(record: PlaceRecord) {
        val app = context.applicationContext as bot.dusk.mobile.DuskApplication
        app.appScope.launch { try { dusk.connect(record.id) } catch (_: Exception) {} }
    }

    fun go(next: Step) { problem = null; busy = false; stack.add(Shown(++made, next)) }
    fun back() {
        if (stack.size > 1) { problem = null; busy = false; stack.removeAt(stack.lastIndex) } else onClose?.invoke()
    }
    fun replace(next: Step) { problem = null; busy = false; stack[stack.lastIndex] = stack.last().copy(step = next) }

    LaunchedEffect(Unit) { account.load() }

    // a link opened from outside while first run is up asks before it links
    val pending by PendingLink.link.collectAsStateWithLifecycle()
    LaunchedEffect(pending) {
        val link = pending ?: return@LaunchedEffect
        if ((step as? Step.Confirm)?.link != link) go(Step.Confirm(link))
    }
    val pendingSignIn by PendingLink.signIn.collectAsStateWithLifecycle()
    LaunchedEffect(pendingSignIn) {
        val asked = PendingLink.takeSignIn() ?: return@LaunchedEffect
        if ((step as? Step.SignInFor)?.email != asked.email) go(Step.SignInFor(asked.email))
    }

    /** Links from a scanned, opened, pasted or typed payload; sign-in codes sign the account in instead. */
    fun link(raw: String, onFail: (Problem) -> Unit = { problem = it }) {
        if (busy) return
        val input = PairingInput.parse(raw)
        keyboard?.hide()
        busy = true
        problem = null
        scope.launch {
            try {
                when (input) {
                    is PairingInput.PhoneSignInCode -> {
                        account.phoneCode(input.code)
                        haptics.play(Haptic.Success)
                        busy = false
                        go(Step.Picker)
                    }
                    is PairingInput.SignInLink -> {
                        input.code?.let { account.phoneCode(it) }
                        haptics.play(Haptic.Success)
                        busy = false
                        go(if (input.code != null) Step.Picker else Step.SignIn)
                    }
                    else -> {
                        val record = dusk.pairing.pair(input)
                        (input as? PairingInput.V2)?.payload?.signIn?.let { s ->
                            if (!account.signedIn) launch { try { account.phoneCode(s.code) } catch (_: Exception) {} }
                        }
                        haptics.play(Haptic.Success)
                        busy = false
                        go(Step.Success(record))
                    }
                }
            } catch (e: AccountFailure) {
                haptics.play(Haptic.Error)
                busy = false
                onFail(Problem(null, e.message))
            } catch (e: Exception) {
                if (e is kotlinx.coroutines.CancellationException) throw e
                haptics.play(Haptic.Error)
                busy = false
                onFail(pairProblemOf(e, input).problem(nameOf(input)))
            }
        }
    }

    val cameraPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            cameraDenied = false
            go(Step.Scanner)
        } else {
            haptics.play(Haptic.Error)
            cameraDenied = true
        }
    }

    fun openScanner() {
        if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) return go(Step.Code(paste = false))
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            scope.launch { delay(if (reduce) 0 else 120); go(Step.Scanner) }
        } else {
            cameraPermission.launch(Manifest.permission.CAMERA)
        }
    }

    val page: @Composable (Step) -> Unit = { s ->
        when (s) {
            Step.Welcome -> Welcome(
                cameraDenied = cameraDenied,
                onScan = ::openScanner,
                onLogIn = { go(if (account.signedIn) Step.Picker else Step.SignIn) },
                onCode = { go(Step.Code(paste = false)) },
            )
            Step.SignIn -> SignInFlow(onDone = { replace(Step.Picker) }, onBack = ::back)
            is Step.SignInFor -> if (account.signedIn) {
                LaunchedEffect(Unit) { replace(Step.Picker) }
            } else {
                SignInFlow(onDone = { replace(Step.Picker) }, onBack = ::back, startEmail = s.email)
            }
            Step.Picker -> CloudPicker(
                dusk = dusk,
                onBack = ::back,
                onLinked = { record -> go(Step.Success(record)) },
                onScan = ::openScanner,
                onCode = { go(Step.Code(paste = false)) },
                onSignedOut = { stack.clear(); stack.add(Shown(++made, Step.Welcome)) },
                onAddAccount = { go(Step.SignIn) },
            )
            Step.Scanner -> ScannerStep(
                busy = busy,
                onBack = ::back,
                onCode = { replace(Step.Code(paste = false)) },
                onPaste = { replace(Step.Code(paste = true)) },
                onRead = { raw -> link(raw) { p -> replace(Step.Code(paste = false, afterScan = true)); problem = p } },
            )
            is Step.Code -> CodeStep(
                paste = s.paste,
                afterScan = s.afterScan,
                busy = busy,
                problem = problem,
                onBack = ::back,
                onLink = { link(it) },
                onScanAgain = { replace(Step.Scanner) },
                onSwap = { replace(Step.Code(paste = !s.paste)) },
                onLogIn = { go(if (account.signedIn) Step.Picker else Step.SignIn) },
                onEdit = { problem = null },
            )
            is Step.Confirm -> ConfirmStep(
                link = s.link,
                busy = busy,
                problem = problem,
                onLink = { PendingLink.take(); link(s.link) },
                onCancel = { PendingLink.take(); back() },
                onLogIn = { go(if (account.signedIn) Step.Picker else Step.SignIn) },
            )
            is Step.Success -> SuccessStep(s.record, onFinished = { handOver(s.record); onLinked?.invoke() })
        }
    }

    // Material's shared axis on the expressive scheme: the next step comes in from 30 to the right as this one leaves 30
    // to the left, on the spatial spring, fading on the effects spring; back runs it the other way, following the finger
    val motion = MaterialTheme.motionScheme
    val axis = with(androidx.compose.ui.platform.LocalDensity.current) { 30.dp.roundToPx() }
    val forward = remember(reduce, motion) {
        if (reduce) fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast))
        else (slideInHorizontally(motion.defaultSpatialSpec()) { axis } + fadeIn(motion.defaultEffectsSpec())) togetherWith
            (slideOutHorizontally(motion.defaultSpatialSpec()) { -axis } + fadeOut(motion.fastEffectsSpec()))
    }
    val backward = remember(reduce, motion) {
        if (reduce) fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast))
        else (slideInHorizontally(motion.defaultSpatialSpec()) { -axis } + fadeIn(motion.defaultEffectsSpec())) togetherWith
            (slideOutHorizontally(motion.defaultSpatialSpec()) { axis } + fadeOut(motion.fastEffectsSpec()))
    }

    NavDisplay(
        backStack = stack,
        modifier = Modifier.fillMaxSize().background(DuskTheme.colors.app),
        onBack = { if (step !is Step.Success) back() },
        transitionSpec = { forward },
        popTransitionSpec = { backward },
        predictivePopTransitionSpec = { backward },
        entryProvider = { shown -> NavEntry(shown, contentKey = shown.id) { page(shown.step) } },
    )
    // success hands over on its own; back does nothing while it plays
    BackHandler(enabled = step is Step.Success) {}
    // opened over Home: Back on the first step closes the flow
    BackHandler(enabled = onClose != null && stack.size == 1 && step !is Step.Success) { back() }
}

/** A step on the stack; a step replaced in place keeps its [id], so it swaps without moving. */
@Serializable
private data class Shown(val id: Int, val step: Step)

private val StackSaver = listSaver<SnapshotStateList<Shown>, String>(
    save = { list -> list.map { DuskJson.encodeToString(Shown.serializer(), it) } },
    restore = { saved -> mutableStateListOf<Shown>().apply { saved.forEach { add(DuskJson.decodeFromString(Shown.serializer(), it)) } } },
)

// Welcome / Get started (design-spec 2.1)

@Composable
private fun Welcome(cameraDenied: Boolean, onScan: () -> Unit, onLogIn: () -> Unit, onCode: () -> Unit) {
    val context = LocalContext.current
    FirstRunScreen(
        title = "Your bots, on your phone",
        message = "In dusk bot on your computer, go to Settings › Phone and scan the QR. On dusk cloud? Log in instead.",
        art = { MascotTrio(inks = listOf(MascotInk.getValue(BotColor.Orange), MascotInk.getValue(BotColor.Blue), MascotInk.getValue(BotColor.Green))) },
        content = {
            if (cameraDenied) {
                ProblemLine(
                    Problem("The camera is off", "Turn the camera on in settings, or type the code.", "Open settings"),
                    Modifier.padding(top = 24.dp),
                ) { context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))) }
            }
        },
    ) {
        PrimaryButton("Scan a QR code", onScan, icon = R.drawable.onb_ic_qr_code_scanner)
        TonalButton("Log in to dusk cloud", onLogIn, icon = R.drawable.onb_ic_person)
        QuietButton("Enter a code", onCode, icon = R.drawable.onb_ic_keyboard)
        LinkLine("Need dusk bot on your computer?", "Get it at dusk.bot", onLink = { openUrl(context, "https://dusk.bot/download") })
    }
}

// Confirm (design-spec 2.5)

@Composable
private fun ConfirmStep(link: String, busy: Boolean, problem: Problem?, onLink: () -> Unit, onCancel: () -> Unit, onLogIn: () -> Unit) {
    val name = remember(link) { nameOf(PairingInput.parse(link)) }
    FirstRunScreen(
        title = "Link this phone to $name?",
        message = "This phone sees the same bots and chats.",
        art = { PixelArtImage(PixelArt.Computer, 84.dp) },
        content = { ProblemLine(problem, Modifier.padding(top = 24.dp), onAction = onLogIn) },
    ) {
        PrimaryButton(if (problem != null) "Try again" else "Link", onLink, busy = busy)
        QuietButton("Cancel", onCancel, enabled = !busy)
    }
}

// Code / paste (design-spec 2.5)

/** Uppercase letters and digits in groups of four; the dash comes with the first character of the next group. */
internal fun formatCode(raw: String): String =
    raw.uppercase().filter { it in 'A'..'Z' || it in '0'..'9' }.take(12).chunked(4).joinToString("-")

@Composable
private fun CodeStep(
    paste: Boolean,
    afterScan: Boolean,
    busy: Boolean,
    problem: Problem?,
    onBack: () -> Unit,
    onLink: (String) -> Unit,
    onScanAgain: () -> Unit,
    onSwap: () -> Unit,
    onLogIn: () -> Unit,
    onEdit: () -> Unit,
) {
    val context = LocalContext.current
    val c = DuskTheme.colors
    var value by rememberSaveable(paste, stateSaver = TextFieldValue.Saver) { mutableStateOf(TextFieldValue()) }
    val text = value.text
    val ready = if (paste) text.isNotBlank() else text.replace("-", "").length.let { it == 12 || it == 8 }
    fun submit() { if (ready && !busy) onLink(if (paste) text.trim() else text) }

    FirstRunScreen(
        title = if (paste) "Paste the link" else "Enter the code",
        message = if (paste) "Copy the phone link from dusk bot and paste it here." else "In dusk bot, go to Settings › Phone and enter the code it shows.",
        leading = TopButton(R.drawable.onb_ic_arrow_back, "Back", onBack),
        art = { PixelArtImage(PixelArt.Computer, 76.dp) },
        hideArtWithKeyboard = true,
        content = {
            Box(Modifier.padding(top = 28.dp)) {
                if (paste) {
                    DuskField(
                        value = text,
                        onValueChange = { value = TextFieldValue(it, TextRange(it.length)); onEdit() },
                        label = "Phone link",
                        placeholder = "duskbot://pair?...",
                        invalid = problem != null,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, autoCorrectEnabled = false, imeAction = ImeAction.Go),
                        keyboardActions = KeyboardActions(onGo = { submit() }),
                        trailing = {
                            PasteKey {
                                val clip = context.getSystemService(ClipboardManager::class.java)?.primaryClip
                                val pasted = clip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(context)?.toString()?.trim()
                                if (!pasted.isNullOrEmpty()) { value = TextFieldValue(pasted, TextRange(pasted.length)); onEdit() }
                            }
                        },
                    )
                } else {
                    CodeField(
                        value = value,
                        invalid = problem != null,
                        onChange = { next ->
                            val before = value.text.replace("-", "")
                            var raw = next.text.uppercase().filter { it in 'A'..'Z' || it in '0'..'9' }
                            // backspace over a dash takes the character before it
                            if (raw == before && next.text.length < value.text.length) raw = raw.dropLast(1)
                            val formatted = formatCode(raw)
                            value = TextFieldValue(formatted, TextRange(formatted.length))
                            onEdit()
                            if (formatted.replace("-", "").length == 12 && before.length < 12) onLink(formatted)
                        },
                        onGo = ::submit,
                    )
                }
            }
            ProblemLine(problem, Modifier.padding(top = 20.dp), onAction = onLogIn)
        },
    ) {
        if (afterScan && problem != null && text.isEmpty()) {
            PrimaryButton("Scan again", onScanAgain, icon = R.drawable.onb_ic_qr_code_scanner)
        } else {
            PrimaryButton(if (problem != null) "Try again" else "Link", ::submit, enabled = ready, busy = busy)
        }
        QuietButton(if (paste) "Enter the code instead" else "Paste a link instead", onSwap)
    }
}

@Composable
private fun CodeField(value: TextFieldValue, invalid: Boolean, onChange: (TextFieldValue) -> Unit, onGo: () -> Unit) {
    val c = DuskTheme.colors
    val style = DuskType.field.copy(fontFamily = GeistMono, fontSize = 19.sp, letterSpacing = 0.1.em)
    androidx.compose.foundation.layout.Column(verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
        androidx.compose.material3.Text("Pairing code", style = DuskType.quietButton.copy(fontWeight = androidx.compose.ui.text.font.FontWeight(500)), color = c.inkSecondary)
        val source = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }
        val focused by source.collectIsFocusedAsState()
        val fill = when {
            invalid -> c.danger.copy(alpha = 0.08f)
            focused -> c.tonalStrong
            else -> c.tonal
        }
        val focus = remember { androidx.compose.ui.focus.FocusRequester() }
        LaunchedEffect(Unit) { try { focus.requestFocus() } catch (_: IllegalStateException) {} }
        androidx.compose.foundation.text.BasicTextField(
            value = value,
            onValueChange = onChange,
            singleLine = true,
            textStyle = style.copy(color = c.ink, textAlign = androidx.compose.ui.text.style.TextAlign.Center),
            cursorBrush = androidx.compose.ui.graphics.SolidColor(c.ink),
            interactionSource = source,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, keyboardType = KeyboardType.Ascii, autoCorrectEnabled = false, imeAction = ImeAction.Go),
            keyboardActions = KeyboardActions(onGo = { onGo() }),
            modifier = Modifier.fillMaxWidth().focusRequester(focus).semantics { contentDescription = "Pairing code" },
            decorationBox = { inner ->
                Box(
                    Modifier.fillMaxWidth().heightIn(min = DuskSize.field).background(fill, DuskTheme.shapes.field).padding(horizontal = 16.dp),
                    contentAlignment = androidx.compose.ui.Alignment.Center,
                ) {
                    if (value.text.isEmpty() && !focused) androidx.compose.material3.Text("XXXX-XXXX-XXXX", style = style, color = c.inkTertiary)
                    inner()
                }
            },
        )
    }
}

/** The 52 square paste key beside the link field (radius 16, ink 6%). */
@Composable
private fun PasteKey(onClick: () -> Unit) {
    val source = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }
    Box(
        Modifier
            .size(DuskSize.field)
            .pressScale(source)
            .background(DuskTheme.colors.ink.copy(alpha = 0.06f), DuskTheme.shapes.field)
            .clickable(source, androidx.compose.material3.ripple(), role = Role.Button, onClick = onClick)
            .semantics { contentDescription = "Paste from clipboard" },
        contentAlignment = androidx.compose.ui.Alignment.Center,
    ) { Icon(painterResource(R.drawable.onb_ic_content_paste), null, Modifier.size(22.dp), tint = DuskTheme.colors.ink) }
}

internal fun openUrl(context: Context, url: String) {
    try { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
}
