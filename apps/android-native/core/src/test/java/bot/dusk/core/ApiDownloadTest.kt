package bot.dusk.core

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.nio.file.Files
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong

/** android-core.md #9: a cancelled or failed download leaves no response open and no `.part` file behind. */
class ApiDownloadTest {
    private val server = MockWebServer()
    private lateinit var dir: File
    private lateinit var api: ApiClient

    @Before fun up() { server.start(); dir = Files.createTempDirectory("dusk-dl").toFile(); api = ApiClient(server.url("/"), { "t" }) }
    @After fun down() { server.close(); dir.deleteRecursively() }

    private fun big() = MockResponse.Builder().code(200).body(Buffer().write(ByteArray(2 * 1024 * 1024))).throttleBody(16 * 1024, 100, TimeUnit.MILLISECONDS).build()

    @Test fun cancellingMidBodyEndsAtOnceAndLeavesNoPartFile() = runBlocking {
        server.enqueue(big())
        val to = File(dir, "a/file.bin")
        val read = AtomicLong()
        val job = async(Dispatchers.Default) { api.download("GET", "/f", to) { n, _ -> read.set(n) } }
        withTimeout(5_000) { while (read.get() == 0L) delay(10) }
        val started = System.nanoTime()
        job.cancelAndJoin()
        assertTrue("cancel took ${(System.nanoTime() - started) / 1_000_000} ms", (System.nanoTime() - started) / 1_000_000 < 1_500)
        assertTrue(runCatching { job.await() }.exceptionOrNull() is CancellationException)
        assertFalse(to.exists())
        assertFalse(File(to.path + ".part").exists())
    }

    @Test fun anErrorAnswerLeavesNothingAndTheNextDownloadWorks() = runBlocking {
        server.enqueue(MockResponse.Builder().code(404).body("""{"error":"no such file"}""").build())
        server.enqueue(MockResponse.Builder().code(200).body("hello").build())
        val to = File(dir, "b/file.txt")
        assertTrue(runCatching { api.download("POST", "/f", to) }.exceptionOrNull() is DuskException.NotFound)
        assertFalse(File(to.path + ".part").exists())
        api.download("POST", "/f", to)
        assertEquals("hello", to.readText())
        assertFalse(File(to.path + ".part").exists())
    }
}
