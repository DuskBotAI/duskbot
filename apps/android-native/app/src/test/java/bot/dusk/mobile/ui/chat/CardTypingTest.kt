package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CardTypingTest {
    private val density = Density(1f)
    private var keyboard = 0
    private val card = CardTyping(object : WindowInsets {
        override fun getLeft(density: Density, layoutDirection: LayoutDirection) = 0
        override fun getTop(density: Density) = 0
        override fun getRight(density: Density, layoutDirection: LayoutDirection) = 0
        override fun getBottom(density: Density) = keyboard
    }).apply { top = { 240f } }
    private val field = Any()
    private fun lift(height: Int): Int { keyboard = height; return card.getBottom(density) }

    @Test fun `with nobody typing in a card the chat goes up with the keyboard`() = assertEquals(800, lift(800))

    @Test fun `the chat goes up until the field is at the bar, and comes down the same way`() {
        card.focus(field, true, 300f, density)
        assertEquals(listOf(40, 60, 60), listOf(lift(40), lift(400), lift(800)))
        card.focus(field, false, 0f, density)
        assertFalse(card.typing)
        assertEquals(listOf(60, 60, 25), listOf(lift(800), lift(90), lift(25)))
    }

    @Test fun `a field low in the chat goes up with the whole keyboard`() {
        card.focus(field, true, 1800f, density)
        assertEquals(800, lift(800))
    }

    @Test fun `a field reached with the keyboard already up counts from where it is now`() {
        lift(800)
        card.focus(field, true, 100f, density)
        assertEquals(660, card.getBottom(density))
    }

    @Test fun `a reply growing under the card makes the keyboard give way, never past the start`() {
        card.focus(field, true, 1800f, density); lift(800)
        card.placed(field, 200f, density)
        assertEquals(760, card.getBottom(density))
        card.placed(field, -2000f, density)
        assertEquals(0, card.getBottom(density))
    }

    @Test fun `only the field being typed in counts`() {
        card.focus(field, true, 300f, density); lift(800)
        card.placed(Any(), 0f, density)
        card.focus(Any(), false, 0f, density)
        assertTrue(card.typing)
        assertEquals(60, card.getBottom(density))
    }

    @Test fun `a chat's list counts only what is between the bar and the composer as on screen`() {
        val seen = OnScreen(PaddingValues(top = 1000.dp, bottom = 200.dp), density)
        fun by(offset: Float) = seen.calculateScrollDistance(offset, 100f, 3000f)
        assertEquals(listOf(0f, -400f, 0f, 150f), listOf(by(1000f), by(600f), by(2700f), by(2850f)))
    }
}
