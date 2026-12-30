package bot.dusk.mobile.ui.shell

import android.content.Context
import bot.dusk.core.Dusk
import bot.dusk.mobile.ui.session
import coil3.ImageLoader
import coil3.decode.DataSource
import coil3.decode.ImageSource
import coil3.fetch.FetchResult
import coil3.fetch.Fetcher
import coil3.fetch.SourceFetchResult
import coil3.key.Keyer
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.Options
import coil3.request.crossfade
import okio.Buffer

/**
 * A file the active place serves (`/api/attachments/…`, a bot's photo). It is fetched through the place's own route,
 * which may be a relay, never by plain URL.
 */
data class PlaceFile(val path: String)

/** A picture's model for Coil: place paths go through [PlaceFile], full URLs load as they are. */
fun pictureModel(url: String): Any = if (url.startsWith("/")) PlaceFile(url) else url

/** The app's one image loader: place files over the session, web pictures over OkHttp. */
fun duskImageLoader(context: Context, dusk: () -> Dusk): ImageLoader = ImageLoader.Builder(context)
    .components {
        add(PlaceFileFetcher.Factory(dusk))
        add(PlaceFileKeyer(dusk))
        add(OkHttpNetworkFetcherFactory())
    }
    .crossfade(false)
    .build()

private class PlaceFileFetcher(private val file: PlaceFile, private val options: Options, private val dusk: Dusk) : Fetcher {
    override suspend fun fetch(): FetchResult {
        val api = dusk.session?.api ?: throw IllegalStateException("no place is connected")
        val path = file.path.substringBefore('?')
        val query = file.path.substringAfter('?', "").split('&').filter { it.isNotEmpty() }.associate {
            java.net.URLDecoder.decode(it.substringBefore('='), "UTF-8") to java.net.URLDecoder.decode(it.substringAfter('=', ""), "UTF-8")
        }
        val answer = api.send("GET", path, query)
        return SourceFetchResult(
            source = ImageSource(Buffer().write(answer.body), options.fileSystem),
            mimeType = answer.headers["Content-Type"]?.substringBefore(';'),
            dataSource = DataSource.NETWORK,
        )
    }

    class Factory(private val dusk: () -> Dusk) : Fetcher.Factory<PlaceFile> {
        override fun create(data: PlaceFile, options: Options, imageLoader: ImageLoader): Fetcher = PlaceFileFetcher(data, options, dusk())
    }
}

/** Caches per place: two places can serve different pictures at the same path. */
private class PlaceFileKeyer(private val dusk: () -> Dusk) : Keyer<PlaceFile> {
    override fun key(data: PlaceFile, options: Options): String = "${dusk().places.activeId.value}:${data.path}"
}
