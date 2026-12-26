package bot.dusk.core.data

import bot.dusk.core.model.SearchAnswer
import bot.dusk.core.model.SearchHit
import bot.dusk.core.net.ApiClient

/** Message search across every chat this session may see, or inside one thread (protocol 2.10). */
class SearchRepository(private val api: ApiClient) {
    suspend fun search(query: String, limit: Int = 40, threadId: String? = null): List<SearchHit> {
        val q = query.trim()
        if (q.isEmpty()) return emptyList()
        val params = mapOf("q" to q, "limit" to limit.coerceIn(1, 100).toString(), "threadId" to threadId?.takeIf { it.isNotBlank() })
        return api.get<SearchAnswer>("/api/search", params).hits
    }
}
