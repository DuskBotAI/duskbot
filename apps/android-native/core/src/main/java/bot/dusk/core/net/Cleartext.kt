package bot.dusk.core.net

import okhttp3.HttpUrl
import okhttp3.Interceptor
import java.io.IOException

/** Plain http only to IP literals, `localhost`, `*.local` and `*.ts.net` (src/mobile/cleartext.ts). */
object Cleartext {
    private val IPV4 = Regex("^(25[0-5]|2[0-4]\\d|1?\\d?\\d)(\\.(25[0-5]|2[0-4]\\d|1?\\d?\\d)){3}$")

    fun allowed(host: String): Boolean {
        val h = host.lowercase().trimEnd('.')
        if (h.isEmpty()) return false
        if (h == "localhost") return true
        if (IPV4.matches(h)) return true
        if (h.contains(':') && h.all { it.isDigit() || it in 'a'..'f' || it == ':' || it == '.' || it == '%' || it == '[' || it == ']' }) return true
        val labels = h.split('.')
        if (labels.any { it.isEmpty() }) return false
        if (labels.size >= 2 && labels.last() == "local") return true
        if (labels.size >= 3 && labels[labels.size - 2] == "ts" && labels.last() == "net") return true
        return false
    }

    fun check(url: HttpUrl) {
        if (!url.isHttps && !allowed(url.host)) throw DuskException.CleartextRefused(url.host)
    }

    /** Second line behind [check]: refuses before any byte leaves the phone, so a bearer never rides plain http to a
     * public host whatever builds the request. OkHttp only lets interceptors throw IOException. */
    val interceptor = Interceptor { chain ->
        val url = chain.request().url
        if (!url.isHttps && !allowed(url.host)) throw IOException("cleartext refused for ${url.host}")
        chain.proceed(chain.request())
    }
}
