package bot.dusk.mobile.ui.chat

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.chat.AskCard
import bot.dusk.core.chat.AskDesk
import bot.dusk.core.chat.AskQuestion
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.pressScale
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.delay

internal val Title = ChatBase.copy(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold)
internal val Body = ChatBase.copy(fontSize = 15.sp, lineHeight = 21.sp)
internal val Small = ChatBase.copy(fontSize = 14.sp, lineHeight = 19.sp)
internal val Caption = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp)
private val BlockShape = RoundedCornerShape(12.dp)

/** What a card in the chat needs from its screen. */
class AskHooks(
    val desk: AskDesk,
    /** This phone may keep a command for good. */
    val admin: Boolean,
    val onDecide: (AskCard, AskDesk.Decision) -> Unit,
    val onAnswer: (AskCard) -> Unit,
    /** The place took an answer, or its receipt was lost: read the thread again. */
    val onSettled: () -> Unit,
    /** A field of a card is being typed into, so the chat keeps it in view instead of its newest row. */
    val onTyping: (Boolean) -> Unit,
    /** Steps the bot waits on the person for. */
    val steps: StepHooks,
)

/**
 * A permission or question the bot waits on, answered right in the chat: what it wants in plain words, the command or
 * mail as it stands, and the answers it takes. Once answered it leaves one quiet line, or the question with its answer.
 */
@Composable
fun AskCardView(card: AskCard, name: String, hooks: AskHooks, modifier: Modifier = Modifier) {
    val c = chatColors
    when (val end = card.ending) {
        is AskCard.Ending.Line -> Text(end.text, style = Caption.copy(color = c.inkSecondary), textAlign = TextAlign.Center, modifier = modifier.fillMaxWidth().padding(vertical = 2.dp))
        is AskCard.Ending.Answered -> CardSurface(modifier.semantics(mergeDescendants = true) { contentDescription = "${end.question} You answered: ${end.answer}" }) {
            Text(end.question, style = Body.copy(fontWeight = FontWeight.SemiBold, color = c.inkSecondary))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(painterResource(R.drawable.chat_check), null, tint = c.inkSecondary, modifier = Modifier.padding(top = 2.dp).size(16.dp))
                Text(end.answer, style = Body.copy(color = c.ink))
            }
        }
        null -> {
            val states by hooks.desk.states.collectAsStateWithLifecycle()
            val state = states[card.requestId]
            val busy = AskDesk.busy(state)
            // the row settles by the live stream; one that missed it is read again
            val settled by rememberUpdatedState(hooks.onSettled)
            LaunchedEffect(state) { if (state != null && state != AskDesk.State.Sending) { settled(); delay(3_000); settled() } }
            CardSurface(modifier.semantics { contentDescription = if (card.ask is AskCard.Questions) "Question from $name" else "$name is waiting for your permission" }) {
                when (val ask = card.ask) {
                    is AskCard.Permission -> PermissionBody(card, ask, busy, hooks) { hooks.onDecide(card, it) }
                    is AskCard.Questions -> QuestionBody(card, ask.list, busy, hooks)
                }
                val words = (state as? AskDesk.State.Failed)?.words ?: (state as? AskDesk.State.Closed)?.words
                if (words != null) CardProblem(words)
            }
        }
    }
}

/** A step newer than this app: what the bot needs, and where to do it. */
@Composable
fun WaitingElsewhere(title: String, modifier: Modifier = Modifier) = CardSurface(modifier.semantics(mergeDescendants = true) {}) {
    val c = chatColors
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = Title.copy(color = c.ink))
        Text("Open this chat in dusk bot on your computer to finish this step.", style = Small.copy(color = c.inkSecondary))
    }
}

/** The newest turn ended with no reply: what happened, and the way to ask again. */
@Composable
fun FailedReply(name: String, resetsAt: Long?, onRetry: (() -> Unit)?, modifier: Modifier = Modifier) = CardSurface(modifier) {
    val c = chatColors
    val context = androidx.compose.ui.platform.LocalContext.current
    val reset = resetsAt?.takeIf { it > System.currentTimeMillis() }
    Column(Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text("$name couldn't reply", style = Title.copy(color = c.ink))
        Text(
            if (reset != null) "Its AI reached a usage limit. It resets ${android.text.format.DateUtils.formatDateTime(context, reset, android.text.format.DateUtils.FORMAT_SHOW_TIME or android.text.format.DateUtils.FORMAT_SHOW_WEEKDAY)}."
            else "Something stopped it before it answered.",
            style = Small.copy(color = c.inkSecondary),
        )
    }
    if (onRetry != null) AnswerButton("Try again", AnswerKind.Tonal, enabled = true, onRetry)
}

/** The ground every card in the chat sits on: the bot's own bubble tone. */
@Composable
internal fun CardSurface(modifier: Modifier, content: @Composable () -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(ChatDims.bubbleRadius)).background(chatColors.botBubble).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) { content() }
}

// permission

@Composable
private fun PermissionBody(card: AskCard, p: AskCard.Permission, busy: Boolean, hooks: AskHooks, decide: (AskDesk.Decision) -> Unit) {
    val c = chatColors
    val haptics = DuskTheme.haptics
    val drafts by hooks.desk.drafts.collectAsStateWithLifecycle()
    val edit = drafts[card.requestId]?.edit
    fun edit(next: AskDesk.Edit?) = hooks.desk.draft(card.requestId) { it.copy(edit = next) }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(p.line, style = Title.copy(color = c.ink), modifier = Modifier.semantics { heading() })
        p.summary?.let { Text(it, style = Body.copy(color = c.inkSecondary)) }
    }
    p.review?.let { ReviewBlock(it, edit, !busy, hooks.onTyping, onEdit = ::edit) }
    p.inline?.let { AskBlock(it, code = p.inlineIsCode) }
    p.held?.let { Text(it, style = Small.copy(color = c.inkSecondary)) }
    p.detail?.let { detail ->
        var open by rememberSaveable { mutableStateOf(false) }
        Row(
            Modifier.heightIn(min = ChatDims.touch).clip(RoundedCornerShape(10.dp)).clickable(role = Role.Button) { open = !open }
                .semantics { stateDescription = if (open) "expanded" else "collapsed" }.padding(end = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(if (open) "Hide details" else "Details", style = Small.copy(fontWeight = FontWeight.Medium, color = c.inkSecondary))
            Icon(painterResource(R.drawable.home_expand_more), null, tint = c.inkSecondary, modifier = Modifier.size(16.dp).rotate(if (open) 180f else 0f))
        }
        AnimatedVisibility(
            open,
            enter = expandVertically(tween(200, easing = ChatMotion.easeOut)) + fadeIn(tween(200, easing = ChatMotion.easeOut)),
            exit = shrinkVertically(tween(160, easing = ChatMotion.easeOut)) + fadeOut(tween(130)),
        ) { AskBlock(detail, code = true) }
    }
    Answers {
        AnswerButton(p.denyLabel, AnswerKind.Quiet, !busy) { decide(AskDesk.Decision.Deny) }
        p.review?.takeIf { it.editable }?.let { review ->
            AnswerButton(if (edit == null) "Edit" else "Undo edits", AnswerKind.Tonal, !busy) {
                haptics.play(Haptic.Selection)
                edit(if (edit == null) AskDesk.editOf(review) else null)
            }
        }
        p.always?.takeIf { hooks.admin || it != AskCard.Always.Command }?.let { AnswerButton(it.label, AnswerKind.Tonal, !busy) { decide(AskDesk.Decision.Always) } }
        AnswerButton(p.allowLabel, AnswerKind.Filled, !busy && p.canAllow && (edit == null || p.review?.let { AskDesk.edits(edit, it) } != null)) { decide(AskDesk.Decision.Allow) }
    }
}

/** A mail, message or purchase as it stands; a mail or message opens for edits in place. */
@Composable
private fun ReviewBlock(review: AskCard.Review, edit: AskDesk.Edit?, enabled: Boolean, onTyping: (Boolean) -> Unit, onEdit: (AskDesk.Edit) -> Unit) {
    val c = chatColors
    @Composable fun fact(label: String, value: String) = Column(Modifier.semantics(mergeDescendants = true) {}) {
        Text(label, style = Caption.copy(color = c.inkSecondary))
        Text(value, style = Body.copy(color = c.ink))
    }
    Column(Modifier.fillMaxWidth().clip(BlockShape).background(c.ink.copy(alpha = 0.05f)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        when (review) {
            is AskCard.Review.Email -> if (edit != null) {
                if (!review.reply) {
                    CardField(edit.to, { onEdit(edit.copy(to = it)) }, "To", enabled, onTyping, type = KeyboardType.Email)
                    CardField(edit.subject, { onEdit(edit.copy(subject = it)) }, "Subject", enabled, onTyping)
                }
                CardField(edit.body, { onEdit(edit.copy(body = it)) }, "Email text", enabled, onTyping, tall = true)
            } else {
                if (review.to.isNotEmpty()) fact("To", review.to.joinToString(", "))
                if (review.cc.isNotEmpty()) fact("Cc", review.cc.joinToString(", "))
                if (review.subject.isNotEmpty()) fact("Subject", review.subject)
                Text(review.body, style = Body.copy(color = c.ink))
            }
            is AskCard.Review.Message -> {
                if (review.to.isEmpty()) fact("On", review.app) else fact("To", review.to)
                if (review.reply) Text("Reply in thread", style = Caption.copy(color = c.inkSecondary))
                if (edit != null) CardField(edit.body, { onEdit(edit.copy(body = it)) }, "Message text", enabled, onTyping, tall = true)
                else Text(review.text, style = Body.copy(color = c.ink))
                if (review.attachments > 0) Text(if (review.attachments == 1) "1 attachment" else "${review.attachments} attachments", style = Caption.copy(color = c.inkSecondary))
            }
            is AskCard.Review.Purchase -> {
                Text(review.merchant, style = Caption.copy(color = c.inkSecondary))
                review.items.forEach { item ->
                    Row(Modifier.semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("${item.quantity} ×", style = Body.copy(color = c.inkSecondary))
                        Text(item.name, Modifier.weight(1f), style = Body.copy(color = c.ink))
                        item.price?.let { Text(it, style = Body.copy(color = c.ink, fontFeatureSettings = "tnum")) }
                    }
                }
                review.shipping?.let { fact("Shipping", it) }
                Row(Modifier.semantics(mergeDescendants = true) {}) {
                    Text("Total", Modifier.weight(1f), style = Title.copy(color = c.ink))
                    Text(review.total, style = Title.copy(color = c.ink, fontFeatureSettings = "tnum"))
                }
                review.payment?.let { fact("Paid with", it) }
                review.address?.let { fact("Sent to", it) }
                review.delivery?.let { fact("Arrives", it) }
            }
        }
    }
}

/** A command or note shown whole on a quiet block; a long one scrolls inside it. A command reads left to right in any language. */
@Composable
private fun AskBlock(text: String, code: Boolean) {
    val c = chatColors
    CompositionLocalProvider(LocalLayoutDirection provides if (code) LayoutDirection.Ltr else LocalLayoutDirection.current) {
        SelectionContainer(Modifier.fillMaxWidth().clip(BlockShape).background(c.ink.copy(alpha = 0.05f)).heightIn(max = 220.dp).verticalScroll(rememberScrollState())) {
            Text(text, style = (if (code) DuskType.code.copy(fontSize = 13.sp, lineHeight = 19.sp) else Body).copy(color = c.ink), modifier = Modifier.padding(12.dp))
        }
    }
}

// question

@Composable
private fun QuestionBody(card: AskCard, questions: List<AskQuestion>, busy: Boolean, hooks: AskHooks) {
    val c = chatColors
    val drafts by hooks.desk.drafts.collectAsStateWithLifecycle()
    val draft = drafts[card.requestId] ?: AskDesk.Draft()
    val index = draft.shown.coerceIn(questions.indices)
    val question = questions[index]
    // one question with one choice to make is answered by the tap itself
    val oneTap = questions.size == 1 && !question.multiSelect && question.options.isNotEmpty()
    fun change(edit: (AskDesk.Draft) -> AskDesk.Draft) = hooks.desk.draft(card.requestId, edit)

    fun pick(label: String) {
        change { d ->
            val list = d.picked[index].orEmpty()
            if (question.multiSelect) d.copy(picked = d.picked + (index to if (label in list) list - label else list + label))
            else d.copy(picked = d.picked + (index to listOf(label)), words = d.words - index).let { next ->
                next.copy(shown = questions.indices.firstOrNull { next.answers(it).isEmpty() } ?: index)
            }
        }
        if (oneTap) hooks.onAnswer(card)
    }

    if (questions.size > 1) {
        Text("${questions.indices.count { draft.answers(it).isNotEmpty() }} of ${questions.size} answered", style = Caption.copy(color = c.inkSecondary))
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            questions.forEachIndexed { at, q ->
                val done = draft.answers(at).isNotEmpty()
                Row(
                    Modifier.heightIn(min = ChatDims.touch).clip(CircleShape).background(if (at == index) c.ink.copy(alpha = 0.08f) else Color.Transparent)
                        .clickable(role = Role.Tab) { change { it.copy(shown = at) } }
                        .semantics { selected = at == index; if (done) stateDescription = "Answered" }.padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    if (done) Icon(painterResource(R.drawable.chat_check), null, tint = c.success, modifier = Modifier.size(14.dp))
                    Text(q.header ?: "Question ${at + 1}", style = Small.copy(fontWeight = FontWeight.Medium, color = if (at == index) c.ink else c.inkSecondary), maxLines = 1)
                }
            }
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(question.question, style = Title.copy(color = c.ink), modifier = Modifier.semantics { heading() })
        if (question.multiSelect) Text("Choose all that apply", style = Caption.copy(color = c.inkSecondary))
    }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        question.options.forEach { option ->
            val on = option.label in draft.picked[index].orEmpty()
            Row(
                Modifier.fillMaxWidth().heightIn(min = ChatDims.touch).clip(BlockShape).background(c.ink.copy(alpha = if (on) 0.12f else 0.05f))
                    .clickable(enabled = !busy, role = Role.Button) { pick(option.label) }
                    .semantics { selected = on }.padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(option.label, style = Body.copy(fontWeight = FontWeight.Medium, color = c.ink))
                    option.detail?.let { Text(it, style = Caption.copy(color = c.inkSecondary)) }
                }
                if (on) Icon(painterResource(R.drawable.chat_check), null, tint = c.ink, modifier = Modifier.size(16.dp))
            }
        }
        if (question.takesWords) {
            val words = draft.words[index].orEmpty()
            val sends = questions.size == 1 && (!question.multiSelect || question.options.isEmpty())
            OwnWords(
                words, enabled = !busy, prompt = if (question.options.isEmpty()) "Type your answer" else "Something else…",
                label = if (question.options.isEmpty()) question.question else "Something else",
                onChange = { next ->
                    change { d -> d.copy(words = d.words + (index to next.take(AskQuestion.LONGEST_ANSWER)), picked = if (!question.multiSelect && next.isNotEmpty()) d.picked - index else d.picked) }
                },
                onTyping = hooks.onTyping,
                onSend = if (sends) ({ hooks.onAnswer(card) }) else null,
            )
        }
    }
    if ((!oneTap && question.options.isNotEmpty()) || questions.size > 1) {
        AnswerButton(if (questions.size > 1) "Submit answers" else "Done", AnswerKind.Filled, !busy && draft.complete(questions), Modifier.fillMaxWidth()) { hooks.onAnswer(card) }
    }
}

@Composable
private fun OwnWords(words: String, enabled: Boolean, prompt: String, label: String, onChange: (String) -> Unit, onTyping: (Boolean) -> Unit, onSend: (() -> Unit)?) {
    val c = chatColors
    val ready = words.isNotBlank() && enabled
    Row(Modifier.fillMaxWidth().clip(BlockShape).background(c.ink.copy(alpha = 0.05f)), verticalAlignment = Alignment.Bottom) {
        BasicTextField(
            words, onChange,
            Modifier.weight(1f).heightIn(min = ChatDims.touch).onFocusChanged { onTyping(it.isFocused) }.semantics { contentDescription = label },
            enabled = enabled,
            textStyle = Body.copy(color = c.ink),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            cursorBrush = SolidColor(c.ink),
            maxLines = 6,
            decorationBox = { inner ->
                Box(Modifier.padding(start = 14.dp, end = 8.dp, top = 12.dp, bottom = 12.dp)) {
                    if (words.isEmpty()) Text(prompt, style = Body.copy(color = c.inkSecondary))
                    inner()
                }
            },
        )
        if (onSend != null) Box(
            Modifier.size(ChatDims.touch).clip(CircleShape).clickable(enabled = ready, role = Role.Button, onClick = onSend).semantics { contentDescription = "Send answer" },
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.alpha(if (ready) 1f else 0.35f).size(30.dp).background(c.ink, CircleShape), contentAlignment = Alignment.Center) {
                Icon(painterResource(R.drawable.composer_send), null, tint = c.app, modifier = Modifier.size(16.dp))
            }
        }
    }
}

// answers

internal enum class AnswerKind { Filled, Tonal, Quiet }

/** A card's answer: a 44 capsule, the one that goes ahead in ink, the lasting one tonal, No as plain words. */
@Composable
internal fun AnswerButton(text: String, kind: AnswerKind, enabled: Boolean, onClick: () -> Unit) = AnswerButton(text, kind, enabled, Modifier, onClick)

@Composable
private fun AnswerButton(text: String, kind: AnswerKind, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val c = chatColors
    val source = remember { MutableInteractionSource() }
    val ink = when (kind) { AnswerKind.Filled -> c.app; AnswerKind.Tonal -> c.ink; AnswerKind.Quiet -> c.inkSecondary }
    Box(
        modifier.alpha(if (enabled) 1f else 0.4f).pressScale(source).heightIn(min = ChatDims.touch).clip(CircleShape)
            .background(when (kind) { AnswerKind.Filled -> c.ink; AnswerKind.Tonal -> c.ink.copy(alpha = 0.08f); AnswerKind.Quiet -> Color.Transparent })
            .clickable(source, ripple(color = ink), enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, style = AnswerText.copy(color = ink), textAlign = TextAlign.Center) }
}

private val AnswerText: TextStyle = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold)

/** The answers side by side with the last one taking the room left, or one under another when they don't fit. */
@Composable
internal fun Answers(gap: Dp = 8.dp, content: @Composable () -> Unit) {
    Layout(content, Modifier.fillMaxWidth()) { measurables, k ->
        val space = gap.roundToPx()
        val wide = measurables.map { it.maxIntrinsicWidth(k.maxHeight) }
        val total = wide.sum() + space * (measurables.size - 1)
        if (total <= k.maxWidth) {
            val placed = measurables.mapIndexed { i, m ->
                val w = if (i == measurables.lastIndex) wide[i] + k.maxWidth - total else wide[i]
                m.measure(k.copy(minWidth = w, maxWidth = w, minHeight = 0))
            }
            val h = placed.maxOf { it.height }
            layout(k.maxWidth, h) { var x = 0; placed.forEach { it.placeRelative(x, (h - it.height) / 2); x += it.width + space } }
        } else {
            // the one that goes ahead first, No last, as the platform stacks a dialog's buttons
            val placed = measurables.map { it.measure(k.copy(minWidth = k.maxWidth, minHeight = 0)) }.reversed()
            layout(k.maxWidth, placed.sumOf { it.height } + space * (placed.size - 1)) { var y = 0; placed.forEach { it.placeRelative(0, y); y += it.height + space } }
        }
    }
}
