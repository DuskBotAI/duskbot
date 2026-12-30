package bot.dusk.mobile.ui.settings

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** A section Settings should open at, asked for by another screen just before it opens Settings; read once. */
object SettingsJump {
    private val _section = MutableStateFlow<String?>(null)
    val section: StateFlow<String?> = _section.asStateFlow()

    fun to(section: String) { _section.value = section }

    fun take(): String? = _section.value.also { _section.value = null }
}
