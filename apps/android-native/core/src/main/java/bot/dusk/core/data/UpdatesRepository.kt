package bot.dusk.core.data

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.HttpClients
import bot.dusk.core.net.fetch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.concurrent.TimeUnit

/** Where the release files live: `latest.json` (the newest APK) and `changelog.json` (what each release changed). */
val RELEASES_BASE: HttpUrl = "https://dusk.bot/releases/".toHttpUrl()

/** Always the newest APK: every release carries it forward. */
const val LATEST_APK_URL = "https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot.apk"

/** The changes the phone shows: its own and its server's (plus those written for every app). */
val PHONE_AREAS: Set<String> = setOf("phone", "server")

/** How many changes What's new shows before "See all". */
const val NOTES_SHOWN_FIRST = 5

/** The host updater's state, sent to the server's owner only (shared/server-update.ts ComposeUpdateStatus). */
@Serializable
data class ComposeStatus(
    val supported: Boolean = false,
    val automatic: Boolean = false,
    /** `idle`, `updating`, `updated`, `failed` or `waiting`. */
    val phase: String = "idle",
    val message: String? = null,
)

/** `GET /api/updates/check` (shared/server-update.ts UpdateCheck). */
@Serializable
data class ServerUpdateCheck(
    val current: String = "",
    /** `desktop`, `managed`, `docker`, `podman`, `npm`, `git` or `unknown`. */
    val install: String = "unknown",
    val latest: String? = null,
    val available: Boolean = false,
    val releaseUrl: String? = null,
    val command: String? = null,
    val restart: Boolean? = null,
    val pinned: String? = null,
    val compose: ComposeStatus? = null,
)

/** The newest APK latest.json names; [code] is its build number when it says one. */
data class AndroidBuild(val version: String, val code: Int?, val url: String)

/** latest.json's newer-app parts; missing parts say nothing. */
data class LatestFeed(val version: String?, val android: AndroidBuild?)

/** One change of a release. [area] is `desktop`, `phone`, `server`, `cli` or `all`; [kind] `new`, `better` or `fixed`. */
data class ReleaseItem(val text: String, val area: String, val kind: String? = null, val icon: String? = null, val issue: Int? = null, val pr: Int? = null)

data class Release(val version: String, val date: String? = null, val title: String? = null, val items: List<ReleaseItem>)

/** Changes under one heading of What's new; [kind] null is the one unheaded list of a release that names none. */
data class NoteGroup(val kind: String?, val items: List<ReleaseItem>)

/**
 * Check for updates and What's new: the phone's own APK against latest.json, the place's server through its route, and
 * the release notes from dusk.bot, else from the place. Reads of dusk.bot carry no token.
 */
class UpdatesRepository(
    private val http: OkHttpClient = HttpClients.base,
    private val base: HttpUrl = RELEASES_BASE,
) {
    /** latest.json, or null when it is missing or can't be read. */
    suspend fun latest(): LatestFeed? = try {
        readSite("latest.json")?.let(::parseLatestFeed)
    } catch (e: DuskException) {
        null
    }

    /** Every release with notes, newest first: dusk.bot's changelog, else the place's; empty when neither can be read. */
    suspend fun changelog(place: ApiClient?): List<Release> {
        val direct = try {
            readSite("changelog.json")?.let(::parseChangelog)
        } catch (e: DuskException) {
            null
        }
        if (!direct.isNullOrEmpty() || place == null) return direct.orEmpty()
        return try {
            parseChangelog(place.get<JsonObject>("/api/updates/changelog", background = true))
        } catch (e: DuskException) {
            emptyList()
        }
    }

    /** `GET /api/updates/check`: the server's version and whether a newer one is out. */
    suspend fun check(place: ApiClient): ServerUpdateCheck =
        place.decode(ServerUpdateCheck.serializer(), place.send("GET", "/api/updates/check", timeoutMs = 20_000))

    /** `POST /api/updates/apply {}`: the host updater takes it from here (202). Owner only; 409 when it can't. */
    suspend fun apply(place: ApiClient) {
        place.send("POST", "/api/updates/apply", body = place.jsonBody(JsonObject.serializer(), JsonObject(emptyMap())), timeoutMs = 30_000)
    }

    private suspend fun readSite(name: String): JsonElement? {
        val request = Request.Builder().url(base.resolve(name) ?: return null).header("Accept", "application/json").header("Cache-Control", "no-store").get().build()
        val answer = try {
            http.newBuilder().callTimeout(15, TimeUnit.SECONDS).build().newCall(request).fetch()
        } catch (e: IOException) {
            throw DuskException.Network(e)
        }
        if (answer.status == 404) return null
        if (answer.status !in 200..299) throw ApiClient.errorFor(answer)
        return try {
            DuskJson.parseToJsonElement(answer.text)
        } catch (e: IllegalArgumentException) {
            throw DuskException.Protocol("bad $name", e)
        }
    }
}

private val VERSION = Regex("""^\d+\.\d+\.\d+$""")
private val KINDS = listOf("new", "better", "fixed")
private val AREAS = setOf("desktop", "phone", "server", "cli", "all")
private val ICONS = setOf("spark", "bolt", "check", "cloud", "chat", "phone", "file", "photo", "key", "moon", "eraser", "bell", "eye")
private val DATE = Regex("""^\d{4}-\d{2}-\d{2}$""")
private val APK_URL = Regex("""^https://(github\.com/DuskBotAI/|dusk\.bot/)""")

private fun JsonElement?.string(): String? = (this as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull

private fun JsonElement?.line(max: Int): String? = string()?.replace(Regex("""\s+"""), " ")?.trim()?.take(max)?.ifEmpty { null }

private fun JsonElement?.count(): Int? = (this as? JsonPrimitive)?.takeIf { !it.isString }?.intOrNull?.takeIf { it > 0 }

/** a vs b for plain x.y.z versions; anything else sorts first. */
fun compareRelease(a: String, b: String): Int {
    fun parse(v: String) = if (VERSION.matches(v)) v.split('.').map { it.toLongOrNull() ?: -1L } else listOf(-1L, -1L, -1L)
    val left = parse(a)
    val right = parse(b)
    for (i in 0 until 3) if (left[i] != right[i]) return left[i].compareTo(right[i])
    return 0
}

/** latest.json's body; an APK url anywhere but the release hosts becomes the newest-APK link. */
fun parseLatestFeed(body: JsonElement): LatestFeed {
    val raw = body as? JsonObject
    val version = raw?.get("version").string()?.takeIf { VERSION.matches(it) }
    val android = raw?.get("android") as? JsonObject
    val androidVersion = android?.get("version").string()?.takeIf { VERSION.matches(it) }
    val url = android?.get("url").string()?.takeIf { APK_URL.containsMatchIn(it) } ?: LATEST_APK_URL
    return LatestFeed(version, androidVersion?.let { AndroidBuild(it, android?.get("code").count(), url) })
}

/** Whether this phone's build is older than the newest APK: by build number when both say one, else by x.y.z. */
fun apkBehind(feed: LatestFeed, version: String, build: Int?): Boolean {
    val android = feed.android ?: return false
    if (android.code != null && build != null && build > 0) return android.code > build
    return VERSION.matches(version) && compareRelease(android.version, version) > 0
}

/** The releases a changelog.json body lists, newest first; anything that is not one is dropped. */
fun parseChangelog(body: JsonElement): List<Release> {
    val list = ((body as? JsonObject)?.get("releases") as? kotlinx.serialization.json.JsonArray) ?: return emptyList()
    val releases = mutableListOf<Release>()
    for (entry in list.take(60)) {
        val obj = entry as? JsonObject ?: continue
        val version = obj["version"].line(20)?.takeIf { VERSION.matches(it) } ?: continue
        val items = ((obj["items"] as? kotlinx.serialization.json.JsonArray) ?: emptyList()).take(40).mapNotNull { item ->
            val o = item as? JsonObject ?: return@mapNotNull null
            val text = o["text"].line(300) ?: return@mapNotNull null
            ReleaseItem(
                text = text,
                area = o["area"].string()?.takeIf { it in AREAS } ?: "all",
                kind = o["kind"].string()?.takeIf { it in KINDS },
                icon = o["icon"].string()?.takeIf { it in ICONS },
                issue = o["issue"].count(),
                pr = o["pr"].count(),
            )
        }
        if (items.isEmpty()) continue
        releases += Release(version, obj["date"].line(10)?.takeIf { DATE.matches(it) }, obj["title"].line(120), items)
    }
    return releases.sortedWith { a, b -> compareRelease(b.version, a.version) }
}

/** The releases a surface shows, each keeping only its items for [areas] (and `all`); releases left empty go. */
fun releasesFor(releases: List<Release>, areas: Set<String> = PHONE_AREAS): List<Release> = releases.mapNotNull { release ->
    val items = release.items.filter { it.area == "all" || it.area in areas }
    if (items.isEmpty()) null else release.copy(items = items)
}

/** Changes under New, Better and Fixed, each in its written order; one unheaded group when none says which it is. */
fun groupChanges(items: List<ReleaseItem>): List<NoteGroup> {
    if (items.none { it.kind != null }) return if (items.isEmpty()) emptyList() else listOf(NoteGroup(null, items))
    return KINDS.mapNotNull { kind ->
        val inKind = items.filter { (it.kind ?: "better") == kind }
        if (inKind.isEmpty()) null else NoteGroup(kind, inKind)
    }
}

/** The heading of a [NoteGroup]. */
fun kindLabel(kind: String): String = when (kind) {
    "new" -> "New"
    "fixed" -> "Fixed"
    else -> "Better"
}

/** Where the phone's own check stands. */
sealed interface PhoneCheck {
    data object Checking : PhoneCheck
    /** [feed] null: latest.json couldn't be read. */
    data class Done(val feed: LatestFeed?) : PhoneCheck
}

/** Where the server's check stands. */
sealed interface ServerCheck {
    data object Checking : ServerCheck
    data object Failed : ServerCheck
    data class Done(val check: ServerUpdateCheck) : ServerCheck
    data object Updating : ServerCheck
}

/** What a row's tap does. */
enum class UpdateAct { Apply, Copy, Release, Check, Download }

/** One row of Check for updates: its label, the line under it, the value on its right and what tapping it does. */
data class UpdateRow(val label: String, val detail: String? = null, val value: String? = null, val act: UpdateAct? = null, val url: String? = null)

/** The phone's own row: this build against latest.json. */
fun phoneRow(check: PhoneCheck, version: String, build: Int?, product: String = "dusk bot"): UpdateRow {
    val label = "$product $version"
    if (check is PhoneCheck.Checking) return UpdateRow(label, value = "Checking…")
    val feed = (check as PhoneCheck.Done).feed ?: return UpdateRow(label, detail = "Couldn't check for updates. Try again.", value = "Check for updates", act = UpdateAct.Check)
    val android = feed.android ?: return UpdateRow(label)
    if (apkBehind(feed, version, build)) return UpdateRow(label, detail = "${android.version} is out", value = "Download", act = UpdateAct.Download, url = android.url)
    return UpdateRow(label, detail = "You're up to date")
}

/** The server's row, and what its tap does: the host updater, its update command, or its release page. */
fun serverRow(row: ServerCheck, product: String = "dusk bot"): UpdateRow {
    val title = "Server"
    return when (row) {
        ServerCheck.Checking -> UpdateRow(title, value = "Checking…")
        ServerCheck.Failed -> UpdateRow(title, detail = "Couldn't check for updates. Try again.", value = "Check for updates", act = UpdateAct.Check)
        ServerCheck.Updating -> UpdateRow(title, detail = "Updating server…")
        is ServerCheck.Done -> {
            val check = row.check
            val label = "Server ${check.current}"
            val latest = check.latest
            val out = latest?.let { "$it is out." }
            when {
                check.install == "managed" -> UpdateRow(label, detail = "Kept up to date for you")
                check.install == "desktop" -> UpdateRow(label, detail = if (check.available && out != null) out else "Updates with the $product app on that computer")
                !check.available || out == null -> UpdateRow(label, detail = "You're up to date")
                check.compose?.supported == true -> UpdateRow(label, detail = out, value = "Update now", act = UpdateAct.Apply)
                check.pinned != null -> UpdateRow(label, detail = "$out The operator pinned ${check.pinned}. Change the pin on the host to upgrade.")
                check.command != null -> UpdateRow(label, detail = "$out Update with: ${check.command}", value = "Copy", act = UpdateAct.Copy)
                check.releaseUrl != null -> UpdateRow(label, detail = out, value = "See the release", act = UpdateAct.Release, url = check.releaseUrl)
                else -> UpdateRow(label, detail = out)
            }
        }
    }
}
