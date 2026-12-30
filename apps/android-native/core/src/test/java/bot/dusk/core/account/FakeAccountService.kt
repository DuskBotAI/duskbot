package bot.dusk.core.account

import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.RecordedRequest
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap

/** Answers by method, path and (optionally) bearer; the last answer queued for a route repeats. Unknown routes get 404. */
class FakeAccountService : Dispatcher() {
    val requests: MutableList<RecordedRequest> = Collections.synchronizedList(mutableListOf())
    private val routes = ConcurrentHashMap<String, ArrayDeque<MockResponse>>()

    fun on(method: String, path: String, vararg answers: MockResponse, token: String? = null) {
        routes[key(method, path, token)] = ArrayDeque(answers.toList())
    }

    fun requests(method: String, path: String): List<RecordedRequest> = synchronized(requests) {
        requests.filter { it.method == method && it.url.encodedPath == path }
    }

    override fun dispatch(request: RecordedRequest): MockResponse {
        requests += request
        val bearer = request.headers["Authorization"]?.removePrefix("Bearer ")
        for (k in listOf(key(request.method!!, request.url.encodedPath, bearer), key(request.method!!, request.url.encodedPath, null))) {
            val queue = routes[k] ?: continue
            synchronized(queue) { if (queue.isNotEmpty()) return if (queue.size > 1) queue.removeFirst() else queue.first() }
        }
        return json(404, """{"error":"not found","code":"not_found"}""")
    }

    private fun key(method: String, path: String, token: String?) = "$method $path ${token.orEmpty()}"

    companion object {
        fun json(code: Int, body: String): MockResponse =
            MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    }
}
