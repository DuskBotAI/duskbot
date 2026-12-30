package bot.dusk.mobile.system

import bot.dusk.mobile.ui.settings.AiConsent
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OutsideRulesTest {
    @Test fun onlyAllowLetsAVoiceCallOrMessageSend() {
        assertTrue(AiConsent.Allowed.letsSend())
        assertFalse(AiConsent.Unset.letsSend())
        assertFalse(AiConsent.Declined.letsSend())
        assertFalse(AiConsent.of("garbage").letsSend())
    }

    @Test fun outsideCallsAndNewChatsAreAsked() {
        assertTrue(Launch.Call("b1", null, confirm = true).needsAsking)
        assertTrue(Launch.NewChat(null, confirm = true).needsAsking)
        assertFalse(Launch.Call("b1", null).needsAsking)
        assertFalse(Launch.NewChat("b1").needsAsking)
        assertFalse(Launch.Open("b1", null).needsAsking)
    }

    @Test fun aYesClearsTheQuestion() {
        assertFalse(Launch.Call("b1", "t1", confirm = true).confirmed().needsAsking)
        assertFalse(Launch.NewChat(null, confirm = true).confirmed().needsAsking)
    }
}
