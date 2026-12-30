@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package bot.dusk.mobile.ui.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.data.ModelsState
import bot.dusk.core.data.scheduleWords
import bot.dusk.core.model.Backup
import bot.dusk.core.model.FreshSession
import bot.dusk.core.model.LimitMode
import bot.dusk.core.model.ModelSelection
import bot.dusk.core.model.WireBot
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotBodies
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.chat.ModelSheet
import bot.dusk.mobile.ui.chat.labelOf
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.settings.RowLabel
import bot.dusk.mobile.ui.settings.SettingsRow
import bot.dusk.mobile.ui.settings.SwitchRow
import bot.dusk.mobile.ui.settings.segment
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.GeistMono
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

@Composable
internal fun ProfileSubPage(key: ProfileKey, model: ProfileModel, bot: WireBot, models: ModelsState, pop: () -> Unit, push: (ProfileKey) -> Unit) {
    when (key) {
        ProfileKey.Thinking -> ThinkingPage(model, bot, models, pop)
        ProfileKey.Voice -> VoicePage(model, bot, pop)
        ProfileKey.Speed -> SpeedPage(model, bot, pop)
        ProfileKey.Language -> LanguagePage(model, bot, pop)
        ProfileKey.Identity -> IdentityPage(model, bot, pop)
        ProfileKey.Instructions -> InstructionsPage(model, bot, pop)
        ProfileKey.Memory -> MemoryPage(model, bot, pop)
        ProfileKey.Skills -> SkillsPage(model, bot, pop, push)
        is ProfileKey.SkillPage -> SkillPage(model, key.name, pop)
        ProfileKey.Sessions -> SessionsPage(model, bot, pop)
        ProfileKey.Folder -> FolderPage(model, bot, pop)
        ProfileKey.Backups -> BackupsPage(model, bot, models, pop)
        ProfileKey.Limit -> LimitPage(model, bot, pop)
        is ProfileKey.Routine -> RoutinePage(model, key.id, pop)
        ProfileKey.Root -> Unit
    }
}

private fun pick(haptics: bot.dusk.mobile.ui.theme.DuskHaptics, then: () -> Unit) { haptics.play(Haptic.Selection); then() }

@Composable
private fun ThinkingPage(model: ProfileModel, bot: WireBot, models: ModelsState, pop: () -> Unit) {
    val haptics = DuskTheme.haptics
    val selection = bot.tasks?.firstOrNull { it.threadId == model.threadId }?.modelSelection ?: bot.modelSelection
    val levels = models.effortLevels(selection)
    val current = selection?.effort?.takeIf { it in levels }
    ProfilePage("Thinking", pop) {
        section("levels", hint = current?.let { "${effortLabel(it)} thinking. Higher is slower but more careful." } ?: "The model decides how hard to think.") {
            (listOf<String?>(null) + levels).forEach { level ->
                RadioRow(level?.let(::effortLabel) ?: "Default", selected = level == current) {
                    if (level != current && selection != null) pick(haptics) { model.setModel(selection.copy(effort = level), busy = bot.busy == true) }
                }
            }
        }
    }
}

@Composable
private fun VoicePage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val haptics = DuskTheme.haptics
    LaunchedEffect(Unit) { model.loadVoices(bot.voice) }
    val current = bot.voice?.takeIf { it.isNotEmpty() }
    ProfilePage("Voice", pop) {
        section("voices", hint = "The voice ${bot.name} speaks with in voice chat.") {
            Loaded(model.voices, "Voices", { model.loadVoices(bot.voice) }, rows = 4) { voices ->
                RadioRow("Default", selected = current == null) { if (current != null) pick(haptics) { model.patchBot(mapOf("voice" to JsonPrimitive(""))) } }
                if (current != null && voices.none { it.id == current }) RadioRow("Current voice", selected = true) {}
                voices.forEach { v ->
                    RadioRow(v.name.ifEmpty { v.id }, selected = v.id == current, detail = v.description?.takeIf { it.isNotBlank() }) {
                        if (v.id != current) pick(haptics) { model.patchBot(mapOf("voice" to JsonPrimitive(v.id))) }
                    }
                }
            }
        }
    }
}

@Composable
private fun SpeedPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val haptics = DuskTheme.haptics
    val prefs by model.voicePrefs.of(bot.id).collectAsStateWithLifecycle()
    ProfilePage("Speed", pop) {
        section("speeds", hint = "Kept on this phone.") {
            BotVoicePrefs.SPEEDS.forEach { s -> RadioRow(BotVoicePrefs.speedLabel(s), selected = s == prefs.first) { pick(haptics) { model.voicePrefs.setSpeed(bot.id, s) } } }
        }
    }
}

@Composable
private fun LanguagePage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val haptics = DuskTheme.haptics
    val prefs by model.voicePrefs.of(bot.id).collectAsStateWithLifecycle()
    ProfilePage("Language", pop) {
        section("languages", hint = "Kept on this phone.") {
            BotVoicePrefs.LANGUAGES.forEach { (code, name) -> RadioRow(name, selected = code == prefs.second) { pick(haptics) { model.voicePrefs.setLanguage(bot.id, code) } } }
        }
    }
}

/** A form page's Save: the one primary, and a sentence under it when the place refused. */
@Composable
private fun SaveButton(enabled: Boolean, busy: Boolean, failure: String?, onSave: () -> Unit) {
    val c = DuskTheme.colors
    Column(Modifier.padding(horizontal = 16.dp)) {
        PrimaryButton("Save", onSave, Modifier.fillMaxWidth(), enabled = enabled, busy = busy)
        if (failure != null) {
            Text(failure, style = DuskType.detail, color = c.danger, modifier = Modifier.padding(top = 8.dp, start = 4.dp).semantics { liveRegion = LiveRegionMode.Assertive })
        }
    }
}

@Composable
private fun IdentityPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    var name by remember { mutableStateOf(bot.name) }
    var title by remember { mutableStateOf(bot.title.orEmpty()) }
    var blurb by remember { mutableStateOf(bot.description.orEmpty()) }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    val changed = name.trim() != bot.name || title.trim() != bot.title.orEmpty() || blurb.trim() != bot.description.orEmpty()
    ProfilePage("Name and role", pop) {
        item("fields") {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                DuskField(name, { name = it.take(60) }, "Name", invalid = name.isBlank())
                DuskField(title, { title = it.take(80) }, "Title", placeholder = "Describe what your agent does")
                DuskField(blurb, { blurb = it.take(200) }, "What it does", placeholder = "One line on what this bot is for")
            }
        }
        item("save") {
            SaveButton(changed && name.isNotBlank(), busy, failure) {
                busy = true
                failure = null
                scope.launch {
                    failure = model.patchBotNow(mapOf("name" to JsonPrimitive(name.trim()), "title" to JsonPrimitive(title.trim()), "description" to JsonPrimitive(blurb.trim())))
                    busy = false
                    if (failure == null) { haptics.play(Haptic.Success); pop() } else haptics.play(Haptic.Error)
                }
            }
        }
    }
}

@Composable
private fun TextArea(value: String, onChange: (String) -> Unit, label: String, placeholder: String) {
    val c = DuskTheme.colors
    BasicTextField(
        value, onChange,
        Modifier.padding(horizontal = 16.dp).fillMaxWidth().heightIn(min = 220.dp).semantics { contentDescription = label },
        textStyle = DuskType.body.copy(color = c.ink),
        cursorBrush = SolidColor(c.ink),
        decorationBox = { inner ->
            Box(Modifier.fillMaxWidth().heightIn(min = 220.dp).clip(RoundedCornerShape(20.dp)).background(c.menu).padding(16.dp)) {
                if (value.isEmpty()) Text(placeholder, style = DuskType.body, color = c.inkTertiary)
                inner()
            }
        },
    )
}

@Composable
private fun InstructionsPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    var text by remember { mutableStateOf(bot.soul.orEmpty()) }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    ProfilePage("Instructions", pop) {
        item("soul") { TextArea(text, { text = it }, "Instructions", "How should ${bot.name} work? What should it always or never do?") }
        item("save") {
            SaveButton(text != bot.soul.orEmpty(), busy, failure) {
                busy = true
                failure = null
                scope.launch {
                    failure = model.patchBotNow(mapOf("soul" to JsonPrimitive(text)))
                    busy = false
                    if (failure == null) { haptics.play(Haptic.Success); pop() } else haptics.play(Haptic.Error)
                }
            }
        }
    }
}

@Composable
private fun MemoryPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val c = DuskTheme.colors
    val scope = rememberCoroutineScope()
    var adding by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { model.loadMemory() }
    val on = bot.memoryEnabled != false
    ProfilePage("What it remembers", pop) {
        section("switch") {
            SwitchRow("Let this bot use memory", on, { v -> model.patchBot(mapOf("memoryEnabled" to JsonPrimitive(v))) })
        }
        section("notes", "Notes", hint = "${bot.name} keeps these tidy on its own.") {
            Loaded(model.memory, "Notes", { model.loadMemory(keep = false) }, rows = 3) { memory ->
                if (memory.notes.isEmpty()) QuietRow("Nothing remembered yet.")
                memory.notes.forEach { n ->
                    val source = remember { MutableInteractionSource() }
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu).padding(start = 16.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(n.text, style = DuskType.rowPreview, color = c.ink, modifier = Modifier.weight(1f))
                        Box(
                            Modifier.heightIn(min = DuskSize.touch).clip(CircleShape).clickable(role = Role.Button) { model.forget(n) }
                                .semantics { contentDescription = "Forget “${n.text.take(60)}”" }.padding(horizontal = 12.dp),
                            contentAlignment = Alignment.Center,
                        ) { Text("Forget", style = DuskType.quietButton, color = c.inkSecondary) }
                    }
                }
            }
        }
        if (model.memory.ready?.canAdd != false) item("add") {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                DuskField(adding, { adding = it.take(500) }, "Add a note", placeholder = "Tell ${bot.name} something to remember")
                PrimaryButton("Add note", {
                    busy = true
                    scope.launch { if (model.addNote(adding.trim())) adding = ""; busy = false }
                }, Modifier.fillMaxWidth(), enabled = adding.isNotBlank() && model.memory is Load.Ready, busy = busy)
            }
        }
    }
}

@Composable
private fun SkillsPage(model: ProfileModel, bot: WireBot, pop: () -> Unit, push: (ProfileKey) -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    var link by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { model.loadSkills() }
    ProfilePage("Skills", pop) {
        section("installed", hint = "Turning a skill on shows you the whole skill first.") {
            Loaded(model.skills, "Skills", { model.loadSkills(keep = false) }, rows = 3) { skills ->
                if (skills.isEmpty()) QuietRow("${bot.name} has no skills yet.")
                skills.forEach { s ->
                    val source = remember { MutableInteractionSource() }
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu)
                            .clickable(source, ripple(color = c.ink), role = Role.Button) { push(ProfileKey.SkillPage(s.name)) }
                            .padding(start = 16.dp, end = 12.dp, top = 10.dp, bottom = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(s.name, style = RowLabel, color = c.ink)
                            s.description?.takeIf { it.isNotBlank() }?.let { Text(it, style = DuskType.detail, color = c.inkSecondary, maxLines = 2, modifier = Modifier.padding(top = 2.dp)) }
                        }
                        if (s.switchable) HouseSwitch(s.enabled, { on ->
                            haptics.play(Haptic.Selection)
                            if (on) push(ProfileKey.SkillPage(s.name)) else model.setSkill(s, false)
                        }, Modifier.semantics { contentDescription = "${s.name} on" })
                    }
                }
            }
        }
        item("add") {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                DuskField(link, { link = it.take(2000); failure = null }, "Add from a link", placeholder = "Paste a skill link or owner/repo", invalid = failure != null)
                PrimaryButton("Add skill", {
                    busy = true
                    scope.launch {
                        failure = model.addSkill(link.trim())
                        busy = false
                        if (failure == null) { link = ""; haptics.play(Haptic.Success) } else haptics.play(Haptic.Error)
                    }
                }, Modifier.fillMaxWidth(), enabled = link.isNotBlank(), busy = busy)
                failure?.let { Text(it, style = DuskType.detail, color = c.danger, modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive }) }
            }
        }
    }
}

@Composable
private fun SkillPage(model: ProfileModel, name: String, pop: () -> Unit) {
    val c = DuskTheme.colors
    val scope = rememberCoroutineScope()
    val skill = model.skills.ready?.firstOrNull { it.name == name }
    var text by remember { mutableStateOf<String?>(null) }
    var loaded by remember { mutableStateOf(false) }
    var asking by remember { mutableStateOf(false) }
    var removing by remember { mutableStateOf(false) }
    LaunchedEffect(name) { skill?.let { text = model.skillText(it) }; loaded = true }
    ProfilePage(name, pop) {
        if (skill == null) { section("gone") { QuietRow("This skill is no longer here.") }; return@ProfilePage }
        if (skill.warnings.isNotEmpty()) section("warnings", "Read before turning it on") {
            skill.warnings.forEach { w -> QuietRow(w) }
        }
        section("actions") {
            if (skill.switchable) {
                SettingsRow(if (skill.enabled) "Turn off" else "Turn on", chevron = false, onClick = { model.setSkill(skill, !skill.enabled); if (!skill.enabled) pop() })
            }
            if (skill.removable) SettingsRow("Remove", danger = true, chevron = false, onClick = { asking = true })
        }
        section("text", "The skill") {
            val source = remember { MutableInteractionSource() }
            Box(Modifier.fillMaxWidth().segment(source, c.menu).padding(16.dp)) {
                when {
                    text != null -> Text(text!!, style = DuskType.detail.copy(fontFamily = GeistMono), color = c.ink)
                    loaded -> Text("Couldn't read the skill's file. Check that your computer is on.", style = DuskType.detail, color = c.inkSecondary)
                    else -> Text("Reading…", style = DuskType.detail, color = c.inkSecondary)
                }
            }
        }
    }
    if (asking && skill != null) {
        Confirm(
            title = "Remove the skill “${skill.name}”?",
            body = "${skill.name} goes from this bot. You can add it again from its link.",
            action = "Remove", busy = removing,
            onAction = { removing = true; scope.launch { val ok = model.removeSkill(skill); removing = false; asking = false; if (ok) pop() } },
            onDismiss = { asking = false },
        )
    }
}

@Composable
private fun SessionsPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val haptics = DuskTheme.haptics
    val fresh = bot.freshSession
    val idles = (FreshSession.IDLE_CHOICES + listOfNotNull(fresh?.idleHours)).distinct().sorted()
    fun set(key: String, value: JsonElement) = pick(haptics) { model.patchBot(mapOf(key to value)) }
    ProfilePage("Sessions", pop) {
        section("fresh", "Fresh session", hint = "A fresh session starts with nothing earlier in context. The chat stays, and memory carries over.") {
            RadioRow("Never", selected = fresh == null || (!fresh.daily && fresh.idleHours == null)) { if (fresh != null) set("freshSession", JsonNull) }
            RadioRow("Every day", selected = fresh?.daily == true, detail = "Your first message from 4 am") { if (fresh?.daily != true) set("freshSession", FreshSession.day()) }
            idles.forEach { h ->
                RadioRow(freshLabel(FreshSession(idleHours = h)), selected = fresh?.idleHours == h) { if (fresh?.idleHours != h) set("freshSession", FreshSession.idle(h)) }
            }
        }
        section("compact", "Compact at", hint = "How full the AI's context gets before older messages are summarized.") {
            val choices = listOf<Double?>(0.5, 0.7, null, 0.9)
            choices.forEach { f ->
                RadioRow(f?.let(::percent) ?: "80% (default)", selected = bot.compactAt == f) {
                    if (bot.compactAt != f) set("compactAt", f?.let { JsonPrimitive(it) } ?: JsonNull)
                }
            }
        }
    }
}

@Composable
private fun FolderPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    var choosing by remember { mutableStateOf(bot.cwd != null) }
    var path by remember { mutableStateOf(bot.cwd.orEmpty()) }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    ProfilePage("Working folder", pop) {
        section("where", hint = "Where ${bot.name} keeps and edits files.") {
            RadioRow("Its own private folder", selected = !choosing, detail = "Nothing on this computer is touched") {
                if (choosing) { choosing = false; failure = null; if (bot.cwd != null) pick(haptics) { model.patchBot(mapOf("cwd" to JsonNull)) } }
            }
            RadioRow("A folder you choose", selected = choosing, detail = "Desktop, a project, downloads") { choosing = true }
        }
        if (choosing) {
            item("path") {
                DuskField(path, { path = it.take(1000); failure = null }, "Folder on your computer", Modifier.padding(horizontal = 16.dp), placeholder = "/Users/you/Projects/site", invalid = failure != null)
            }
            item("save") {
                SaveButton(path.isNotBlank() && path.trim() != bot.cwd, busy, failure) {
                    busy = true
                    scope.launch {
                        failure = model.patchBotNow(mapOf("cwd" to JsonPrimitive(path.trim())), "That folder isn't on your computer. Check the path and try again.")
                        busy = false
                        if (failure == null) haptics.play(Haptic.Success) else haptics.play(Haptic.Error)
                    }
                }
            }
        }
    }
}

@Composable
private fun BackupsPage(model: ProfileModel, bot: WireBot, models: ModelsState, pop: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    var adding by remember { mutableStateOf(false) }
    val list = bot.fallback.orEmpty()
    fun save(next: List<Backup>) {
        haptics.play(Haptic.Selection)
        val value: JsonElement = if (next.isEmpty()) JsonNull else JsonArray(next.map { b -> buildJsonObject { put("instanceId", b.instanceId); put("model", b.model) } })
        model.patchBot(mapOf("fallback" to value))
    }
    ProfilePage("Backup AIs", pop) {
        section("main", "Main AI") {
            SettingsRow(models.labelOf(bot.modelSelection) ?: "Default", chevron = false)
        }
        section(
            "backups", "Backups",
            hint = "Used only when ${bot.name}'s AI is at its usage limit or can't start on a message. The first one here that can take over does, in that conversation only.",
        ) {
            if (list.isEmpty()) QuietRow("Automatic: your other AIs, tried in order.")
            list.forEachIndexed { i, b ->
                val name = models.modelName(b.instanceId, b.model)
                val source = remember { MutableInteractionSource() }
                Row(
                    Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu).padding(start = 16.dp, end = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                        Text(name, style = RowLabel, color = c.ink)
                        Text("Backup ${i + 1}", style = DuskType.detail, color = c.inkSecondary)
                    }
                    IconKey(R.drawable.chat_arrow_down, "Try $name sooner", enabled = i > 0, rotate = 180f) { save(list.toMutableList().apply { add(i - 1, removeAt(i)) }) }
                    IconKey(R.drawable.chat_arrow_down, "Try $name later", enabled = i < list.lastIndex) { save(list.toMutableList().apply { add(i + 1, removeAt(i)) }) }
                    IconKey(R.drawable.onb_ic_close, "Remove $name from backups") { save(list.filterIndexed { j, _ -> j != i }) }
                }
            }
            SettingsRow("Add a backup AI", onClick = { adding = true }, chevron = false)
        }
    }
    if (adding) {
        ModelSheet(models, null, onRetry = { model.refreshModels() }, onPick = { sel: ModelSelection ->
            if (list.none { it.instanceId == sel.instanceId && it.model == sel.model }) save(list + Backup(sel.instanceId, sel.model))
        }, onDismiss = { adding = false })
    }
}

@Composable
private fun IconKey(icon: Int, label: String, enabled: Boolean = true, rotate: Float = 0f, onClick: () -> Unit) {
    val c = DuskTheme.colors
    Box(
        Modifier.size(DuskSize.touch).clip(CircleShape).clickable(enabled = enabled, role = Role.Button, onClick = onClick).semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, Modifier.size(18.dp).rotate(rotate), tint = if (enabled) c.inkSecondary else c.inkTertiary.copy(alpha = 0.3f)) }
}

@Composable
private fun LimitPage(model: ProfileModel, bot: WireBot, pop: () -> Unit) {
    val haptics = DuskTheme.haptics
    val mode = bot.limitMode ?: LimitMode.WAIT
    ProfilePage("When the AI hits a limit", pop) {
        section("modes", hint = "Used when no backup AI can take over.") {
            LimitMode.ALL.forEach { m ->
                RadioRow(limitModeTitle(m), selected = m == mode, detail = limitModeHint(m), enabled = bot.yourAccess != "view") {
                    if (m != mode) pick(haptics) { model.patchBot(mapOf("limitMode" to JsonPrimitive(m))) }
                }
            }
        }
    }
}

@Composable
private fun RoutinePage(model: ProfileModel, id: String, pop: () -> Unit) {
    val c = DuskTheme.colors
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    val routine = model.routines.ready?.firstOrNull { it.id == id }
    var asking by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var running by remember { mutableStateOf(false) }
    ProfilePage(routine?.name ?: "Routine", pop) {
        if (routine == null) { section("gone") { QuietRow("This routine is no longer here.") }; return@ProfilePage }
        section("when", "When") {
            SwitchRow("On schedule", routine.enabled, { on -> model.setRoutineEnabled(id, on) }, detail = routine.scheduleWords())
        }
        if (routine.prompt.isNotBlank()) section("what", "What it does") {
            val source = remember { MutableInteractionSource() }
            Box(Modifier.fillMaxWidth().segment(source, c.menu).padding(16.dp)) { Text(routine.prompt, style = DuskType.rowPreview, color = c.ink) }
        }
        section("actions") {
            SettingsRow(if (running) "Starting…" else "Run now", chevron = false, onClick = {
                if (!running) { running = true; haptics.play(Haptic.Light); scope.launch { model.runRoutine(id); running = false } }
            })
            SettingsRow("Delete", danger = true, chevron = false, onClick = { asking = true })
        }
    }
    if (asking && routine != null) {
        Confirm(
            title = "Delete “${routine.name}”?",
            body = "It stops running and its schedule goes. This can't be undone.",
            action = "Delete", busy = busy,
            onAction = { busy = true; scope.launch { val ok = model.deleteRoutine(id); busy = false; asking = false; if (ok) pop() } },
            onDismiss = { asking = false },
        )
    }
}

private val PICKER_COLORS = listOf("blue", "cyan", "teal", "green", "yellow", "orange", "coral", "red", "pink", "purple")

/** The avatar editor: every body in rows of five, then the colours. A pick saves at once. */
@Composable
internal fun AvatarSheet(bot: WireBot, onPick: (Map<String, JsonElement>) -> Unit, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val fill = botFill(bot.color, c.dark)
    val body = MascotBodies.resolve(bot.mascotBody)
    fun patch(fields: Map<String, JsonElement>) {
        haptics.play(Haptic.Selection)
        onPick(if (bot.avatarCrop != null && bot.avatarCrop != "mascot") fields + ("avatarCrop" to JsonPrimitive("mascot")) else fields)
    }
    DuskSheet(onDismiss = onDismiss, title = "Edit avatar") {
        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            MascotBodies.defs.keys.chunked(5).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { id ->
                        val chosen = id == body
                        Box(
                            Modifier.size(56.dp).clip(RoundedCornerShape(16.dp))
                                .background(if (chosen) c.ink.copy(alpha = 0.08f) else Color.Transparent)
                                .clickable(role = Role.RadioButton, onClickLabel = "Choose") { if (!chosen) patch(mapOf("mascotBody" to JsonPrimitive(id))) }
                                .semantics { selected = chosen; contentDescription = "${id.replaceFirstChar { it.uppercase() }} character shape" },
                            contentAlignment = Alignment.Center,
                        ) { Mascot(id, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(36.dp)) }
                    }
                }
            }
            Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                PICKER_COLORS.forEach { color ->
                    val chosen = bot.color == color
                    Box(
                        Modifier.size(width = 32.dp, height = DuskSize.touch).clickable(role = Role.RadioButton) { if (!chosen) patch(mapOf("color" to JsonPrimitive(color))) }
                            .semantics { selected = chosen; contentDescription = "${color.replaceFirstChar { it.uppercase() }} character color" },
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            Modifier.size(28.dp).then(if (chosen) Modifier.border(2.dp, c.ink.copy(alpha = 0.3f), CircleShape) else Modifier).padding(4.dp)
                                .background(botFill(color, c.dark).mascot, CircleShape),
                        )
                    }
                }
            }
            Box(Modifier.width(1.dp).heightIn(min = 8.dp))
        }
    }
}
