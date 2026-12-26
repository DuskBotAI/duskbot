package bot.dusk.mobile.system

import bot.dusk.mobile.ui.settings.AiConsent

/** A call or a new thread starts something on the place, so one another app asked for is asked first. Opening a chat is not. */
val Launch.needsAsking: Boolean
    get() = when (this) {
        is Launch.Call -> confirm
        is Launch.NewChat -> confirm
        is Launch.Open -> false
    }

/** Typing or speaking to a bot sends it to the bot's AI: only once "Before you chat" was answered Allow on this phone. */
fun AiConsent.letsSend(): Boolean = this == AiConsent.Allowed
