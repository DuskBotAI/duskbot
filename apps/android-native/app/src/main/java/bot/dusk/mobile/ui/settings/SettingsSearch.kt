package bot.dusk.mobile.ui.settings

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType

/** Where a search hit goes: a page, a section of the list (its row lights up), a web page or a new email. */
sealed interface SettingGo {
    data class Pane(val pane: SettingsPane) : SettingGo
    data class Section(val key: String) : SettingGo
    data class Link(val url: String) : SettingGo
    data object Mail : SettingGo
}

/** One leaf of Settings as search knows it: the row's own label, the group it sits in, and other words for it. */
data class SettingHit(val row: String, val where: String, @DrawableRes val icon: Int, val words: String, val go: SettingGo) {
    private val haystack = "$row $where $words".lowercase()
    fun matches(query: String): Boolean = query.lowercase().split(' ').filter { it.isNotBlank() }.all { it in haystack }
}

/** Every row search can find, in the order Settings shows them. */
internal fun settingHits(signedIn: Boolean, hasPlaces: Boolean): List<SettingHit> = buildList {
    if (hasPlaces) add(SettingHit("Your clouds and computers", "Places", R.drawable.home_cloud, "place server vps mac computer laptop switch wake asleep online remove", SettingGo.Section("places")))
    if (signedIn) add(SettingHit("Add another account", "Account", R.drawable.settings_ic_person_add, "sign in log in email switch account", SettingGo.Section("identity")))
    else add(SettingHit("Sign in to dusk cloud", "Account", R.drawable.settings_ic_login, "log in sign in account email", SettingGo.Section("account")))
    add(SettingHit("All notifications", "Notifications", R.drawable.onb_ic_notifications, "inbox alerts unread read all", SettingGo.Pane(SettingsPane.Inbox)))
    add(SettingHit("Turn on notifications", "Notifications", R.drawable.onb_ic_notifications, "alerts push notify sound", SettingGo.Section("notifications")))
    add(SettingHit("Send a test notification", "Notifications", R.drawable.onb_ic_notifications, "alerts push notify test", SettingGo.Section("notifications")))
    add(SettingHit("Appearance", "This phone", R.drawable.onb_ic_palette, "dark light theme mode night colour color", SettingGo.Section("phone")))
    add(SettingHit("Text size", "This phone", R.drawable.onb_ic_text_fields, "font bigger smaller larger read zoom", SettingGo.Pane(SettingsPane.TextSize)))
    add(SettingHit("Haptics", "This phone", R.drawable.settings_ic_vibration, "vibrate vibration buzz feel", SettingGo.Section("phone")))
    add(SettingHit("Reduce effects", "This phone", R.drawable.settings_ic_reduce, "glass blur motion animation battery saver calm", SettingGo.Section("phone")))
    add(SettingHit("Model", "Your AI", R.drawable.settings_ic_memory, "claude gpt engine llm ai brain", SettingGo.Pane(SettingsPane.Model)))
    add(SettingHit("Sharing with your AI", "Your AI", R.drawable.settings_ic_verified_user, "privacy consent data share", SettingGo.Pane(SettingsPane.Sharing)))
    add(SettingHit("Help and support", "Help and about", R.drawable.settings_ic_help, "support faq problem question", SettingGo.Link(HELP)))
    add(SettingHit("Contact us", "Help and about", R.drawable.onb_ic_mail, "email feedback write", SettingGo.Mail))
    add(SettingHit("Privacy policy", "Help and about", R.drawable.settings_ic_lock, "privacy data legal", SettingGo.Link(PRIVACY)))
    add(SettingHit("Terms of use", "Help and about", R.drawable.settings_ic_description, "terms legal", SettingGo.Link(TERMS)))
    if (signedIn) {
        add(SettingHit("Sign out", "Account", R.drawable.onb_ic_logout, "log out leave", SettingGo.Section("account")))
        add(SettingHit("Delete account", "Account", R.drawable.onb_ic_delete, "remove erase close account", SettingGo.Section("delete")))
    }
}

/** The label of the row a search hit landed on; that row tints for a moment. */
internal val LocalRowHighlight = compositionLocalOf<String?> { null }

/** The search field at the top of Settings: a 48 capsule in the row colour, the glass's search glyph, and a clear key. */
@Composable
internal fun SettingsSearchField(state: TextFieldState, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    Row(
        modifier.fillMaxWidth().height(48.dp).background(c.menu, CircleShape).padding(start = 16.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(painterResource(R.drawable.home_search), null, Modifier.size(20.dp), tint = c.inkSecondary)
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (state.text.isEmpty()) Text("Search settings", style = DuskType.field, color = c.inkTertiary)
            BasicTextField(
                state,
                Modifier.fillMaxWidth().semantics { contentDescription = "Search settings" },
                textStyle = DuskType.field.copy(color = c.ink),
                lineLimits = TextFieldLineLimits.SingleLine,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                cursorBrush = SolidColor(c.ink),
            )
        }
        if (state.text.isNotEmpty()) {
            Box(
                Modifier.size(DuskSize.touch).clickable(role = Role.Button) { state.clearText() }.semantics { contentDescription = "Clear search" },
                contentAlignment = Alignment.Center,
            ) { Icon(painterResource(R.drawable.home_close), null, Modifier.size(18.dp), tint = c.inkSecondary) }
        }
    }
}

/** What matches the query, each row with the group it lives in; or what to try when nothing does. */
@Composable
internal fun SearchResults(query: String, hits: List<SettingHit>, onPick: (SettingHit) -> Unit) {
    val c = DuskTheme.colors
    if (hits.isEmpty()) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("No settings match “$query”", style = DuskType.emptyTitle, color = c.ink)
            Text("Try a shorter word, like “dark” or “text”.", style = DuskType.emptyBody, color = c.inkSecondary, modifier = Modifier.padding(top = 6.dp))
        }
        return
    }
    SettingsSection {
        hits.forEach { hit -> SettingsRow(hit.row, icon = hit.icon, detail = hit.where, onClick = { onPick(hit) }) }
    }
}

/** A row colour with a tonal fill laid over it, for a cutout that has to match a tonal disc. */
internal fun Color.blendTonal(tonal: Color): Color {
    val a = tonal.alpha
    return Color(red * (1 - a) + tonal.red * a, green * (1 - a) + tonal.green * a, blue * (1 - a) + tonal.blue * a, 1f)
}

internal const val HELP = "https://dusk.bot/support"
internal const val PRIVACY = "https://dusk.bot/privacy"
internal const val TERMS = "https://dusk.bot/terms"
