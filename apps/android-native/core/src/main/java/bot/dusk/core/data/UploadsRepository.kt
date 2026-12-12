package bot.dusk.core.data

import bot.dusk.core.model.FileUpload
import bot.dusk.core.model.ImageUpload
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.delay
import kotlinx.serialization.serializer
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.UUID

/** A stored upload, ready to be referenced in a message's text. */
sealed interface AttachmentRef {
    val path: String
    val name: String
    data class Image(override val path: String, override val name: String, val mime: String, val width: Int?, val height: Int?) : AttachmentRef
    data class File(override val path: String, override val name: String, val mime: String?, val bytes: Long) : AttachmentRef
}

/**
 * Uploads are raw bytes, then referenced in the message text (protocol 2.6). An `uploadId` per file makes a repeat
 * return the same stored file.
 */
class UploadsRepository(private val api: ApiClient) {
    suspend fun image(bytes: ByteArray, mime: String, name: String, uploadId: String = UUID.randomUUID().toString()): AttachmentRef {
        require(mime in IMAGE_MIMES) { "not an image type the place stores: $mime" }
        if (bytes.size > IMAGE_MAX_BYTES) return file(bytes, name, mime, uploadId)
        val answer = withRetry {
            api.decode(serializer<ImageUpload>(), api.send("POST", "/api/attachments", mapOf("uploadId" to uploadId), bytes.toRequestBody(mime.toMediaTypeOrNull())))
        }
        return AttachmentRef.Image(answer.path, name, answer.mime, answer.media?.w, answer.media?.h)
    }

    suspend fun file(bytes: ByteArray, name: String, mime: String?, uploadId: String = UUID.randomUUID().toString()): AttachmentRef {
        require(bytes.size <= FILE_MAX_BYTES) { "file over 25 MB" }
        val type = (mime ?: "application/octet-stream").toMediaTypeOrNull()
        val answer = withRetry {
            api.decode(serializer<FileUpload>(), api.send("POST", "/api/files", mapOf("name" to name, "uploadId" to uploadId), bytes.toRequestBody(type)))
        }
        return AttachmentRef.File(answer.path, answer.name, answer.mime, answer.bytes)
    }

    /** Message bytes of a stored file (`POST /api/threads/:t/messages/:m/file`). */
    suspend fun download(threadId: String, messageId: String, path: String): ByteArray {
        val body = """{"path":${bot.dusk.core.net.DuskJson.encodeToString(serializer<String>(), path)}}""".toRequestBody(ApiClient.JSON)
        return api.send("POST", "/api/threads/$threadId/messages/$messageId/file", body = body).body
    }

    private suspend fun <T> withRetry(block: suspend () -> T): T {
        var attempt = 0
        while (true) {
            try {
                return block()
            } catch (e: DuskException) {
                val again = e.retryable || (e is DuskException.Http && e.status in setOf(408, 425))
                if (!again || attempt >= 2) throw e
                attempt++
                delay(500L * attempt)
            }
        }
    }

    companion object {
        val IMAGE_MIMES = setOf("image/png", "image/jpeg", "image/gif", "image/webp")
        const val IMAGE_MAX_BYTES = 10 * 1024 * 1024
        const val FILE_MAX_BYTES = 25 * 1024 * 1024
        const val PASTE_UPLOAD_BYTES = 900 * 1024

        /** The message text with attachments and long pastes appended, each in its own paragraph (composer-attachments.ts). */
        fun compose(text: String, attachments: List<AttachmentRef>, pastes: List<String> = emptyList()): String {
            val parts = mutableListOf<String>()
            if (text.isNotBlank()) parts += text.trim()
            attachments.forEach { a ->
                val tag = if (a is AttachmentRef.Image) "attached-image" else "attached-file"
                parts += """<$tag path="${escape(a.path)}" name="${escape(a.name)}" />"""
            }
            pastes.forEachIndexed { i, p -> parts += "<pasted-text index=\"${i + 1}\">\n$p\n</pasted-text>" }
            return parts.joinToString("\n\n")
        }

        fun escape(value: String): String = buildString {
            value.forEach { c ->
                append(when (c) { '&' -> "&amp;"; '"' -> "&quot;"; '<' -> "&lt;"; '>' -> "&gt;"; '\t' -> "&#9;"; '\r' -> "&#13;"; '\n' -> "&#10;"; else -> c.toString() })
            }
        }
    }
}
