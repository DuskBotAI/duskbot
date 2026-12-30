package bot.dusk.mobile.ui.home

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class HomeReorderTest {
    @Test fun moveTakesAnItemToItsNewSlot() {
        assertEquals(listOf("b", "c", "a"), HomeReorder.move(listOf("a", "b", "c"), 0, 2))
        assertEquals(listOf("c", "a", "b"), HomeReorder.move(listOf("a", "b", "c"), 2, 0))
        assertEquals(listOf("a", "b"), HomeReorder.move(listOf("a", "b"), 0, 5))
        assertEquals(listOf("a", "b"), HomeReorder.move(listOf("a", "b"), 1, 1))
    }

    @Test fun aGroupsNewOrderFillsTheSlotsItsBotsHeldAndLeavesTheRest() {
        val all = listOf("p", "a", "x", "b", "y", "c")
        assertEquals(listOf("p", "c", "x", "a", "y", "b"), HomeReorder.fleetOrder(all, listOf("c", "a", "b")))
    }

    @Test fun aGroupWithNoChangeOrUnknownIdsKeepsTheFleetValid() {
        val all = listOf("a", "b", "c")
        assertEquals(all, HomeReorder.fleetOrder(all, listOf("a", "b")))
        assertEquals(listOf("b", "a", "c"), HomeReorder.fleetOrder(all, listOf("gone", "b", "a")))
        assertEquals(all, HomeReorder.fleetOrder(all, listOf("a", "a")))
        assertEquals(all.toSet(), HomeReorder.fleetOrder(all, listOf("c", "b")).toSet())
    }

    @Test fun aDropSendsOnlyItsGroupInTheNewOrder() {
        val all = listOf("p", "a", "x", "b", "y", "c")
        assertEquals(listOf("c", "a", "b"), HomeReorder.groupOrder(all, listOf("c", "a", "b")))
        // a bot deleted meanwhile is left out, so the place doesn't refuse the whole order
        assertEquals(listOf("b", "a"), HomeReorder.groupOrder(all, listOf("gone", "b", "a")))
    }

    @Test fun aDropWithNothingToSaveSendsNothing() {
        val all = listOf("a", "b", "c")
        assertNull(HomeReorder.groupOrder(all, listOf("a", "c")))
        assertNull(HomeReorder.groupOrder(all, listOf("b", "b")))
        assertNull(HomeReorder.groupOrder(all, listOf("gone", "a")))
        assertNull(HomeReorder.groupOrder(all, emptyList()))
    }

    @Test fun theDesktopLinkNamesTheThreadAndTheBot() {
        assertEquals("duskbot://thread/t-1?bot=b_2", HomeReorder.desktopLink("t-1", "b_2"))
        assertEquals("duskbot://thread/room-9", HomeReorder.desktopLink("room-9", null))
    }

    @Test fun linkPartsAreEscapedAsEncodeUriComponentDoes() {
        assertEquals("a%20b%2Fc%3Fd%26e", HomeReorder.uriComponent("a b/c?d&e"))
        assertEquals("-_.!~*'()", HomeReorder.uriComponent("-_.!~*'()"))
        assertEquals("%C3%A9", HomeReorder.uriComponent("é"))
    }
}
