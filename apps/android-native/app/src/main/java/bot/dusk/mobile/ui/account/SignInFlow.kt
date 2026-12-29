package bot.dusk.mobile.ui.account

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.platform.LocalDensity
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.browser.auth.AuthTabIntent
import bot.dusk.mobile.DuskApplication
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.account.OAuthProvider
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.onboarding.parts.EmailKeyboard
import bot.dusk.mobile.ui.onboarding.parts.FirstRunScreen
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.Problem
import bot.dusk.mobile.ui.onboarding.parts.ProblemLine
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.onboarding.parts.QuietPair
import bot.dusk.mobile.ui.onboarding.parts.TonalButton
import bot.dusk.mobile.ui.onboarding.parts.TopButton
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.GeistMono
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Sign in (design-spec 2.2): Google or Apple through the browser, or an email code. [onDone] once signed in. Hosted by
 * first run and by Settings ("Log in", "Add another account"). [startEmail] fills the email field (a sign-in link).
 */
@Composable
fun SignInFlow(onDone: () -> Unit, onBack: () -> Unit, startEmail: String = "") {
    val context = LocalContext.current
    val account = remember { AccountStore.get(context) }
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    val keyboard = androidx.compose.ui.platform.LocalSoftwareKeyboardController.current
    val providers by account.providers.collectAsStateWithLifecycle()
    val browser by account.browserResult.collectAsStateWithLifecycle()

    // typed fields and the code step survive rotation
    var email by rememberSaveable { mutableStateOf(startEmail) }
    var sentTo by rememberSaveable { mutableStateOf<String?>(null) }
    var resendAt by rememberSaveable { mutableLongStateOf(0L) }
    var code by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf<String?>(null) }
    var problem by remember { mutableStateOf<Problem?>(null) }

    LaunchedEffect(Unit) { account.load(); account.loadProviders() }

    fun fail(e: Throwable) {
        haptics.play(Haptic.Error)
        busy = null
        problem = Problem(null, (e as? AccountFailure ?: AccountFailure.Failed).message)
    }

    // a browser sign-in comes back through AuthCallbackActivity
    LaunchedEffect(browser) {
        val result = browser ?: return@LaunchedEffect
        account.consumeBrowserResult()
        result.onSuccess { haptics.play(Haptic.Success); busy = null; onDone() }.onFailure(::fail)
    }
    // the person closed the tab without finishing: let them pick again
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (busy?.startsWith("browser:") == true) scope.launch { delay(1_200); if (busy?.startsWith("browser:") == true && account.browserResult.value == null) busy = null }
    }

    // the browser hands the sign-in straight back to the app that asked; an older one opens duskbot://auth instead, which
    // comes back through AuthCallbackActivity (and asks which app, when both dusk bot apps are installed)
    val authTab = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val link = result.data?.data?.takeIf { result.resultCode == AuthTabIntent.RESULT_OK } ?: return@rememberLauncherForActivityResult
        (context.applicationContext as DuskApplication).appScope.launch { account.browserFinish(link.toString()) }
    }

    fun browserSignIn(provider: OAuthProvider) {
        if (busy != null) return
        busy = "browser:${provider.wire}"
        problem = null
        scope.launch {
            try {
                val url = account.browserStart(provider)
                AuthTabIntent.Builder().build().launch(authTab, Uri.parse(url), AUTH_SCHEME)
            } catch (e: Exception) {
                fail(AccountFailure.NoBrowser)
            }
        }
    }

    fun send() {
        if (busy != null) return
        busy = "send"
        problem = null
        keyboard?.hide()
        scope.launch {
            try {
                val sent = account.emailStart(email)
                sentTo = sent.email
                resendAt = sent.resendAt
                code = ""
                busy = null
            } catch (e: AccountFailure) {
                fail(e)
            }
        }
    }

    fun verify() {
        if (busy != null || code.length != 8) return
        busy = "verify"
        problem = null
        keyboard?.hide()
        scope.launch {
            try {
                account.emailVerify(code)
                haptics.play(Haptic.Success)
                busy = null
                onDone()
            } catch (e: AccountFailure) {
                if (e is AccountFailure.Expired || e is AccountFailure.WrongCode) code = ""
                fail(e)
            }
        }
    }

    // email to code and back moves on Material's shared axis, on the expressive spatial spring
    val motion = MaterialTheme.motionScheme
    val axis = with(LocalDensity.current) { 30.dp.roundToPx() }
    val reduce = rememberReduceMotion()
    AnimatedContent(
        sentTo,
        transitionSpec = {
            val ahead = if (targetState != null) 1 else -1
            if (reduce) fadeIn(motion.defaultEffectsSpec()) togetherWith fadeOut(motion.fastEffectsSpec())
            else (slideInHorizontally(motion.defaultSpatialSpec()) { axis * ahead } + fadeIn(motion.defaultEffectsSpec())) togetherWith
                (slideOutHorizontally(motion.defaultSpatialSpec()) { -axis * ahead } + fadeOut(motion.fastEffectsSpec()))
        },
        contentKey = { it != null },
        label = "signInPhase",
    ) { address ->
    if (address == null) {
        BackHandler(onBack = onBack)
        FirstRunScreen(
            title = "Log in to dusk bot",
            message = "Your account finds your dusk cloud and keeps this phone linked.",
            leading = TopButton(R.drawable.onb_ic_arrow_back, "Back", onBack),
            art = { PixelArtImage(PixelArt.Key, 60.dp) },
            hideArtWithKeyboard = true,
            content = {
                Column(Modifier.fillMaxWidth().padding(top = 28.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    val list = providers.orEmpty()
                    // the providers arrive a moment after the page; they open their own room instead of pushing the field down in one jump
                    AnimatedVisibility(
                        list.isNotEmpty(),
                        enter = expandVertically(motion.defaultSpatialSpec(), expandFrom = Alignment.Top) + fadeIn(motion.defaultEffectsSpec()),
                        exit = shrinkVertically(motion.fastSpatialSpec()) + fadeOut(motion.fastEffectsSpec()),
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (OAuthProvider.Google in list) TonalButton("Continue with Google", { browserSignIn(OAuthProvider.Google) }, icon = R.drawable.onb_mark_google, brandMark = true, busy = busy == "browser:google", enabled = busy == null || busy == "browser:google")
                            if (OAuthProvider.Apple in list) TonalButton("Continue with Apple", { browserSignIn(OAuthProvider.Apple) }, icon = R.drawable.onb_mark_apple, busy = busy == "browser:apple", enabled = busy == null || busy == "browser:apple")
                            OrRule()
                        }
                    }
                    DuskField(
                        value = email,
                        onValueChange = { email = it; problem = null },
                        label = "Email",
                        placeholder = "name@example.com",
                        invalid = problem != null,
                        keyboardOptions = EmailKeyboard.copy(imeAction = ImeAction.Send),
                        keyboardActions = KeyboardActions(onSend = { if (email.isNotBlank()) send() }),
                    )
                    ProblemLine(problem, Modifier.padding(top = 12.dp))
                }
            },
        ) {
            PrimaryButton("Send code", ::send, enabled = email.isNotBlank() && (busy == null || busy == "send"), busy = busy == "send")
            Legal()
        }
    } else {
        BackHandler { sentTo = null; problem = null; scope.launch { account.cancelEmail() } }
        FirstRunScreen(
            title = "Check your email",
            message = "We sent an 8-digit code to $address.",
            leading = TopButton(R.drawable.onb_ic_arrow_back, "Back") { sentTo = null; problem = null },
            art = { PixelArtImage(PixelArt.Mailbox, 60.dp) },
            hideArtWithKeyboard = true,
            content = {
                Column(Modifier.fillMaxWidth().padding(top = 28.dp)) {
                    DuskField(
                        value = code,
                        onValueChange = { next ->
                            val digits = next.filter(Char::isDigit).take(8)
                            code = digits
                            problem = null
                            if (digits.length == 8) verify()
                        },
                        label = "Code",
                        placeholder = "00000000",
                        autoFocus = true,
                        invalid = problem != null,
                        centered = true,
                        textStyle = DuskType.field.copy(fontFamily = GeistMono, fontSize = 21.sp, letterSpacing = 0.16.em),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { verify() }),
                    )
                    ProblemLine(problem, Modifier.padding(top = 16.dp))
                }
            },
        ) {
            PrimaryButton("Sign in", ::verify, enabled = code.length == 8 && (busy == null || busy == "verify"), busy = busy == "verify")
            var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
            LaunchedEffect(resendAt) { while (now < resendAt) { delay(1_000); now = System.currentTimeMillis() } }
            QuietPair {
                QuietButton("Change email", { sentTo = null; problem = null; scope.launch { account.cancelEmail() } })
                QuietButton("Resend code", ::send, enabled = now >= resendAt && busy == null)
            }
        }
    }
    }
}

private const val AUTH_SCHEME = "duskbot"

@Composable
private fun OrRule() {
    val c = DuskTheme.colors
    Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.weight(1f).height(1.dp).background(c.ink.copy(alpha = 0.08f)))
        Text("Or", style = DuskType.detail, color = c.inkTertiary)
        Box(Modifier.weight(1f).height(1.dp).background(c.ink.copy(alpha = 0.08f)))
    }
}

/** "By continuing you agree to the Terms of use and the Privacy policy", 13/20, links inline. */
@Composable
private fun Legal() {
    val c = DuskTheme.colors
    val link = TextLinkStyles(SpanStyle(color = c.ink, fontWeight = FontWeight(600), textDecoration = TextDecoration.Underline))
    Text(
        buildAnnotatedString {
            append("By continuing you agree to the ")
            withLink(LinkAnnotation.Url("https://dusk.bot/terms", link)) { append("Terms of use") }
            append(" and the ")
            withLink(LinkAnnotation.Url("https://dusk.bot/privacy", link)) { append("Privacy policy") }
        },
        style = DuskType.detail.copy(lineHeight = 20.sp, textAlign = TextAlign.Center),
        color = c.inkSecondary,
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
    )
}
