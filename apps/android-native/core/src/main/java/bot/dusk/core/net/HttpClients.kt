package bot.dusk.core.net

import okhttp3.CookieJar
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit

/** One connection pool for the app. Redirects are never followed and no cookies are kept (protocol 1.8). */
object HttpClients {
    val base: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .cookieJar(CookieJar.NO_COOKIES)
            .addInterceptor(Cleartext.interceptor)
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .build()
    }

    /** The live stream: no read timeout, its own watchdog decides when it is dead. */
    val stream: OkHttpClient by lazy {
        base.newBuilder().readTimeout(0, TimeUnit.MILLISECONDS).retryOnConnectionFailure(false).build()
    }
}
