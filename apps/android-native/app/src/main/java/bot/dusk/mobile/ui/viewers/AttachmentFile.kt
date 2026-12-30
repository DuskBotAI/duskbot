package bot.dusk.mobile.ui.viewers

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.webkit.MimeTypeMap
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import bot.dusk.core.Dusk
import bot.dusk.core.model.MessageFileBody
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.session
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException

/** What opens a file: decided by its name, as the place names it. */
enum class FileKind { Video, Audio, Pdf, Markdown, Text, Other;

    companion object {
        fun of(name: String): FileKind = when (name.substringAfterLast('.', "").lowercase()) {
            "mp4", "m4v", "mov", "webm", "mkv", "3gp" -> Video
            "mp3", "m4a", "aac", "wav", "ogg", "oga", "opus", "flac" -> Audio
            "pdf" -> Pdf
            "md", "markdown" -> Markdown
            "txt", "text", "log", "csv", "tsv", "json", "yaml", "yml", "xml", "ini", "toml" -> Text
            else -> Other
        }
    }
}

/** A file a message shares, as the viewer needs it. [messageId] and [threadId] grant the download (protocol 2.4). */
data class SharedFile(val threadId: String, val messageId: String, val path: String, val name: String) {
    val kind: FileKind get() = FileKind.of(name)
    val mime: String get() = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"
}

sealed interface FileState {
    /** [read] of [total] bytes so far; [total] is null when the place does not say. */
    data class Loading(val read: Long, val total: Long?) : FileState
    data class Ready(val file: File) : FileState
    data object Failed : FileState
}

/** The file on this phone: from the cache when it was opened before, else downloaded with progress. [retry] starts again. */
@Stable
class FileLoad internal constructor() {
    var state: FileState by mutableStateOf(FileState.Loading(0, null))
        internal set
    internal var attempt by mutableIntStateOf(0)
    fun retry() { if (state is FileState.Failed) { state = FileState.Loading(0, null); attempt++ } }
}

@Composable
fun rememberFileLoad(dusk: Dusk, file: SharedFile): FileLoad {
    val context = LocalContext.current
    val load = remember(file) { FileLoad() }
    LaunchedEffect(file, load.attempt) {
        var shown = -1L
        load.state = try {
            FileState.Ready(fetch(context, dusk, file) { read, total ->
                // a step every 128 KB is smooth enough and keeps a fast download from flooding the UI
                if (read - shown >= 128 * 1024 || read == total) { shown = read; load.state = FileState.Loading(read, total) }
            })
        } catch (_: DuskException) {
            FileState.Failed
        } catch (_: IOException) {
            FileState.Failed
        }
    }
    return load
}

private suspend fun fetch(context: Context, dusk: Dusk, file: SharedFile, progress: (Long, Long?) -> Unit): File {
    val placeId = dusk.places.active?.id ?: "none"
    val safeName = file.name.replace(Regex("[^A-Za-z0-9._ -]"), "_").take(120).ifBlank { "file" }
    val target = File(context.cacheDir, "attachments/${safe(placeId)}/${safe(file.messageId)}/$safeName")
    if (target.isFile && target.length() > 0) return target
    // a file this phone is still sending is read from where it was picked
    if (file.path.startsWith("content:") || file.path.startsWith("file:")) {
        return withContext(Dispatchers.IO) {
            target.parentFile?.mkdirs()
            // copied beside the target and renamed, so an interrupted copy never reads as a cached file
            val part = File(target.path + ".part")
            try {
                context.contentResolver.openInputStream(Uri.parse(file.path))?.use { input -> part.outputStream().use { input.copyTo(it) } }
                    ?: throw IOException("unreadable")
                if (!part.renameTo(target)) throw IOException("could not save the file")
            } finally {
                part.delete()
            }
            target
        }
    }
    val api = dusk.session?.api ?: throw DuskException.Network(IOException("not connected"))
    api.download(
        "POST", "/api/threads/${file.threadId}/messages/${file.messageId}/file", target,
        body = api.jsonBody(MessageFileBody.serializer(), MessageFileBody(file.path)),
        onProgress = progress,
    )
    return target
}

private fun safe(id: String) = id.replace(Regex("[^A-Za-z0-9_.-]"), "_")

/** A content uri other apps can read for [file], through the app's FileProvider. */
fun shareUri(context: Context, file: File): Uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)

/** Hands [file] to the app the phone uses for its type. False when no app on the phone opens it. */
fun openElsewhere(context: Context, file: File, mime: String): Boolean {
    val view = Intent(Intent.ACTION_VIEW).setDataAndType(shareUri(context, file), mime)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
        context.startActivity(view)
        true
    } catch (_: ActivityNotFoundException) {
        false
    }
}

fun shareFile(context: Context, file: File, mime: String) {
    val send = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, shareUri(context, file))
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    context.startActivity(Intent.createChooser(send, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
