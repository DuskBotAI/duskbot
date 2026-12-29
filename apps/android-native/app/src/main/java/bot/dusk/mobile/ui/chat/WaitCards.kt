package bot.dusk.mobile.ui.chat

import android.content.ActivityNotFoundException
import android.content.Context
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import bot.dusk.core.chat.WaitCard
import bot.dusk.core.chat.WaitDesk
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.profile.HouseSwitch
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** What a step's card needs from its screen. */
class StepHooks(
    val chat: ChatViewModel,
    /** Shows the asking bot's browser; null where its computer can't be shown. */
    val onOpenBrowser: ((WaitCard) -> Unit)?,
    /** The place took a step, or its receipt was lost: read the thread again. */
    val onSettled: () -> Unit,
    val onTyping: (Boolean) -> Unit,
)

/**
 * A step only the person can take, done right in the chat: a secret typed for the place, a site to sign in to, an app to
 * connect. Once done it leaves one quiet line.
 */
@Composable
fun WaitCardView(card: WaitCard, name: String, hooks: StepHooks, modifier: Modifier = Modifier) {
    val c = chatColors
    val haptics = DuskTheme.haptics
    val states by hooks.chat.waits.states.collectAsStateWithLifecycle()
    val state = states[card.id]
    val busy = WaitDesk.busy(state)
    fun take(move: WaitDesk.Move) { haptics.play(if (move == WaitDesk.Move.Skip) Haptic.Light else Haptic.Success); hooks.chat.take(move, card) }

    // the row settles by the live stream; one that missed it is read again
    val settled by rememberUpdatedState(hooks.onSettled)
    LaunchedEffect(state) {
        if (state is WaitDesk.State.Failed) haptics.play(Haptic.Error)
        if (state != null && state != WaitDesk.State.Working) { settled(); delay(3_000); settled() }
    }

    val ending = card.ending
    if (ending != null) {
        Column(modifier.fillMaxWidth().padding(vertical = 2.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(ending, style = Caption.copy(color = c.inkSecondary), textAlign = TextAlign.Center)
            val stuck = (state as? WaitDesk.State.Failed)?.words ?: card.stuck
            if (stuck != null) {
                Text(stuck, style = Caption.copy(color = c.danger), textAlign = TextAlign.Center, modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite })
                AnswerButton("Try again", AnswerKind.Tonal, !busy) { take(WaitDesk.Move.Resume) }
            }
        }
        return
    }
    CardSurface(modifier.semantics { contentDescription = "$name needs you for this step" }) {
        when (val step = card.step) {
            is WaitCard.Secret -> SecretStep(card, step, busy, hooks) { take(WaitDesk.Move.Skip) }
            is WaitCard.SignIn -> SignInStep(card, step, busy, hooks, ::take)
            is WaitCard.Connector -> ConnectorStep(card, step, state, busy, hooks, ::take)
        }
        (state as? WaitDesk.State.Failed)?.let { CardProblem(it.words) }
    }
}

@Composable
private fun StepHead(title: String, sentence: String, reason: String? = null) {
    val c = chatColors
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = Title.copy(color = c.ink), modifier = Modifier.semantics { heading() })
        reason?.let { Text(it, style = Body.copy(color = c.inkSecondary)) }
        if (sentence.isNotEmpty()) Text(sentence, style = Body.copy(color = c.inkSecondary))
    }
}

/**
 * Security: what is typed lives in this composition alone (never in saved state) until it is sealed and sent, and is
 * dropped once the place has it or the person says Not now. The keyboard is told it is a password, so it learns nothing.
 */
@Composable
private fun SecretStep(card: WaitCard, secret: WaitCard.Secret, busy: Boolean, hooks: StepHooks, skip: () -> Unit) {
    val c = chatColors
    val context = LocalContext.current
    val focus = LocalFocusManager.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val mail = secret.use as? WaitCard.Use.Email
    var value by remember(card.id) { mutableStateOf("") }
    var username by remember(card.id) { mutableStateOf("") }
    var totp by remember(card.id) { mutableStateOf("") }
    var address by remember(card.id) { mutableStateOf(mail?.address.orEmpty()) }
    var keep by remember(card.id) { mutableStateOf(true) }
    val typing by rememberUpdatedState(hooks.onTyping)
    DisposableEffect(Unit) { onDispose { typing(false) } }

    val allowed = !secret.needsAdmin || hooks.chat.admin
    val ready = value.isNotBlank() && (mail == null || '@' in address) && !busy
    fun drop() { value = ""; username = ""; totp = "" }
    fun send() {
        if (!ready) return
        focus.clearFocus()
        haptics.play(Haptic.Success)
        val sending = hooks.chat.submit(card, WaitDesk.Typed(value, username, totp, address, keep))
        scope.launch { if (sending.await()) drop() }
    }

    StepHead(secret.label, if (allowed) secret.sentence else "This phone can't change settings here. Add the key in dusk bot on your computer.")
    if (allowed) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (mail != null) CardField(address, { address = it }, "Email address", !busy, hooks.onTyping, type = KeyboardType.Email)
            if (secret.isLogin) CardField(username, { username = it }, "Username or email", !busy, hooks.onTyping, type = KeyboardType.Email)
            CardField(
                value, { value = it }, if (secret.isLogin) "Password" else secret.label, !busy, hooks.onTyping, type = KeyboardType.Password, hidden = true,
                prompt = if (secret.isLogin) "Password" else secret.placeholder.ifEmpty { secret.label }, onDone = ::send,
            )
            if (secret.isLogin) CardField(totp, { totp = it }, "Authenticator setup key, optional", !busy, hooks.onTyping, type = KeyboardType.Password, prompt = "Setup key (optional)")
        }
        if (secret.canBeKept) Row(
            Modifier.fillMaxWidth().heightIn(min = ChatDims.touch).toggleable(keep, enabled = !busy, role = Role.Switch) { keep = it },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Save to Vault", Modifier.weight(1f), style = Body.copy(color = c.ink))
            HouseSwitch(keep, { keep = it }, enabled = !busy)
        }
        secret.help?.let { page ->
            Box(Modifier.heightIn(min = ChatDims.touch).clip(RoundedCornerShape(10.dp)).clickable(role = Role.Button) { openPage(context, page) }, contentAlignment = Alignment.CenterStart) {
                Text("Where to get this key", style = Small.copy(fontWeight = FontWeight.Medium, color = c.ink))
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(painterResource(R.drawable.settings_ic_lock), null, tint = c.inkSecondary, modifier = Modifier.padding(top = 2.dp).size(14.dp))
            Text(secret.note, style = Caption.copy(color = c.inkSecondary))
        }
    }
    Answers {
        AnswerButton("Not now", AnswerKind.Quiet, !busy) { drop(); focus.clearFocus(); skip() }
        if (allowed) AnswerButton("Save securely", AnswerKind.Filled, ready, ::send)
    }
}

@Composable
private fun SignInStep(card: WaitCard, signIn: WaitCard.SignIn, busy: Boolean, hooks: StepHooks, take: (WaitDesk.Move) -> Unit) {
    val haptics = DuskTheme.haptics
    val open = hooks.onOpenBrowser?.takeIf { signIn.opensHere }
    StepHead(signIn.title, signIn.sentence, signIn.reason)
    Answers {
        AnswerButton("Skip", AnswerKind.Quiet, !busy) { take(WaitDesk.Move.Skip) }
        AnswerButton("Done", if (open != null) AnswerKind.Tonal else AnswerKind.Filled, !busy) { take(WaitDesk.Move.Done) }
        if (open != null) AnswerButton("Open browser", AnswerKind.Filled, !busy) { haptics.play(Haptic.Light); open(card) }
    }
}

@Composable
private fun ConnectorStep(card: WaitCard, connector: WaitCard.Connector, state: WaitDesk.State?, busy: Boolean, hooks: StepHooks, take: (WaitDesk.Move) -> Unit) {
    val c = chatColors
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    var alias by remember(card.id) { mutableStateOf("") }
    val allowed = connector.isServer || hooks.chat.admin
    val problem = (state as? WaitDesk.State.Failed)?.words ?: connector.error
    // the app has an account already, so a second one needs a name of its own
    val needsAlias = problem != null && ALIAS_TAKEN.containsMatchIn(problem)
    val waiting = connector.state == WaitCard.Connector.State.Authorizing

    // the app's own page says nothing back, so the place is asked, for as long as that page works
    val owner = LocalLifecycleOwner.current
    val current by rememberUpdatedState(card)
    LaunchedEffect(card.id, waiting) {
        if (!waiting) return@LaunchedEffect
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            repeat(180) {
                if (hooks.chat.connected(current)) { hooks.onSettled(); return@repeatOnLifecycle }
                delay(4_000)
            }
        }
    }

    StepHead(connector.title, if (allowed) connector.sentence else "This phone can't connect apps here. Connect it in dusk bot on your computer.")
    if (needsAlias) CardField(alias, { alias = it }, "Account label", !busy, hooks.onTyping, prompt = "Account label (work, personal…)")
    else if (state == null) connector.error?.let { CardProblem(it) }
    val connected = connector.state == WaitCard.Connector.State.Connected
    if (allowed && !connected) Text("Sign in on the page that opens, never in chat.", style = Caption.copy(color = c.inkSecondary))
    Answers {
        AnswerButton("Not now", AnswerKind.Quiet, !busy) { take(WaitDesk.Move.Skip) }
        if (connected) AnswerButton("Continue task", AnswerKind.Filled, !busy) { take(WaitDesk.Move.Resume) }
        else if (allowed) AnswerButton(
            when (connector.state) {
                WaitCard.Connector.State.Authorizing -> "Open again"
                WaitCard.Connector.State.Failed -> "Try again"
                else -> if (connector.isServer) "Sign in" else "Connect"
            },
            if (waiting) AnswerKind.Tonal else AnswerKind.Filled, !busy && (!needsAlias || alias.isNotBlank()),
        ) {
            haptics.play(Haptic.Light)
            scope.launch { hooks.chat.connect(card, alias.takeIf { needsAlias })?.let { page -> hooks.onSettled(); openPage(context, page) } }
        }
    }
}

private val ALIAS_TAKEN = Regex("account alias.*(?:not replaced|already in use)", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))

private fun openPage(context: Context, url: String) {
    val page = CustomTabsIntent.Builder().build()
    try { page.launchUrl(context, Uri.parse(url)) } catch (_: ActivityNotFoundException) { android.util.Log.w("Dusk", "no browser for a card's page") }
}

/** Why a card's answer or step didn't land. */
@Composable
internal fun CardProblem(words: String) {
    val c = chatColors
    Row(Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(painterResource(R.drawable.chat_alert), null, tint = c.danger, modifier = Modifier.padding(top = 2.dp).size(15.dp))
        Text(words, style = Small.copy(color = c.danger))
    }
}

/** A field of a card. Keys, addresses and passwords read left to right in any language; [hidden] draws dots. */
@Composable
internal fun CardField(
    text: String, onChange: (String) -> Unit, label: String, enabled: Boolean, onTyping: (Boolean) -> Unit,
    type: KeyboardType = KeyboardType.Text, prompt: String = label, hidden: Boolean = false, tall: Boolean = false, onDone: (() -> Unit)? = null,
) {
    val c = chatColors
    val exact = type != KeyboardType.Text
    CompositionLocalProvider(LocalLayoutDirection provides if (exact) LayoutDirection.Ltr else LocalLayoutDirection.current) {
        BasicTextField(
            text, onChange,
            Modifier.fillMaxWidth().heightIn(min = ChatDims.touch).clip(RoundedCornerShape(10.dp)).background(c.app)
                .onFocusChanged { onTyping(it.isFocused) }.semantics { contentDescription = label },
            enabled = enabled,
            textStyle = Body.copy(color = c.ink),
            keyboardOptions = KeyboardOptions(
                capitalization = if (exact) KeyboardCapitalization.None else KeyboardCapitalization.Sentences, autoCorrectEnabled = !exact, keyboardType = type,
                imeAction = if (tall) ImeAction.Default else if (onDone != null) ImeAction.Go else ImeAction.Next,
            ),
            keyboardActions = KeyboardActions(onGo = { onDone?.invoke() }),
            singleLine = !tall,
            minLines = if (tall) 3 else 1,
            maxLines = if (tall) 12 else 1,
            visualTransformation = if (hidden) PasswordVisualTransformation() else VisualTransformation.None,
            cursorBrush = SolidColor(c.ink),
            decorationBox = { inner ->
                Box(Modifier.padding(horizontal = 12.dp, vertical = 11.dp), contentAlignment = Alignment.CenterStart) {
                    if (text.isEmpty()) Text(prompt, style = Body.copy(color = c.inkSecondary), maxLines = 1)
                    inner()
                }
            },
        )
    }
}
