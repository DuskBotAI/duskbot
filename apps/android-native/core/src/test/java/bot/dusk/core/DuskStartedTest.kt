package bot.dusk.core

import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.Transport
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Cold start: NoPlace before the saved places are read must not read as "nothing linked" (android-app.md #9). */
class DuskStartedTest {
    private val store = MemoryKeyValueStore()

    @Test fun nothingSavedStartsAsNoPlace() = runBlocking {
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        assertFalse(dusk.started.value)
        dusk.start()
        assertTrue(dusk.started.value)
        assertEquals(PlaceState.NoPlace, dusk.state.value)
    }

    @Test fun aSavedPlaceIsNeverNoPlaceOnceStarted() = runBlocking {
        val seed = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        // nothing answers here: the connect walk fails, but the state never reads as nothing linked
        seed.places.save(PlaceRecord(id = "p1", environmentId = "env-p1", label = "p1", transport = "companion", origin = "http://127.0.0.1:9", via = listOf(Transport.Local("http://127.0.0.1:9")), sessionRef = PlaceStore.tokenKey("p1"), addedAt = 1, lastUsedAt = 1), "tok")
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        var sawNoPlaceAfterStart = false
        val watch = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Default).launchWatch(dusk) { sawNoPlaceAfterStart = true }
        dusk.start()
        watch.cancel()
        assertTrue(dusk.started.value)
        assertFalse(dusk.state.value is PlaceState.NoPlace)
        assertFalse(sawNoPlaceAfterStart)
    }

    private fun kotlinx.coroutines.CoroutineScope.launchWatch(dusk: Dusk, onBad: () -> Unit) = launch {
        kotlinx.coroutines.flow.combine(dusk.started, dusk.state) { s, p -> s && p is PlaceState.NoPlace }.collect { if (it) onBad() }
    }
}
