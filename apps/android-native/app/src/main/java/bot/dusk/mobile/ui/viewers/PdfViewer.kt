package bot.dusk.mobile.ui.viewers

import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.ui.theme.ChatBase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import me.saket.telephoto.zoomable.ZoomableContentLocation
import me.saket.telephoto.zoomable.rememberZoomableState
import me.saket.telephoto.zoomable.zoomable
import java.io.File

/** A PDF's pages side by side: swipe between them, pinch or double-tap to read closer. The bar says "{n} of {count}". */
@Composable
internal fun BoxScope.PdfPages(file: File, look: ViewerLook, onTitle: (String?) -> Unit) {
    val doc = remember(file) { runCatching { PdfDoc(file) }.getOrNull() }
    DisposableEffect(doc) { onDispose { doc?.close() } }
    if (doc == null || doc.count == 0) {
        Text(
            "This PDF didn't open. Share it to read it in another app.",
            style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, color = look.ink, textAlign = TextAlign.Center),
            modifier = Modifier.align(Alignment.Center).padding(horizontal = 40.dp),
        )
        return
    }
    val pager = rememberPagerState { doc.count }
    val title by rememberUpdatedState(onTitle)
    LaunchedEffect(pager) { snapshotFlow { pager.currentPage }.collect { title("${it + 1} of ${doc.count}") } }
    val width = LocalWindowInfo.current.containerSize.width
    HorizontalPager(pager, Modifier.fillMaxSize(), beyondViewportPageCount = 1, key = { it }) { index ->
        val page by produceState<Bitmap?>(null, doc, index) { value = doc.render(index, (width * 1.25f).toInt().coerceIn(720, 1600)) }
        val zoom = rememberZoomableState()
        val shown = page
        Box(Modifier.fillMaxSize().zoomable(zoom), contentAlignment = Alignment.Center) {
            if (shown != null) {
                LaunchedEffect(shown) { zoom.setContentLocation(ZoomableContentLocation.scaledInsideAndCenterAligned(Size(shown.width.toFloat(), shown.height.toFloat()))) }
                Image(shown.asImageBitmap(), contentDescription = "Page ${index + 1}", contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
            }
        }
    }
}

/** PdfRenderer opens one page at a time, so every render takes the lock. */
private class PdfDoc(file: File) {
    private val fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    private val renderer = PdfRenderer(fd)
    private val lock = Mutex()
    private var closed = false
    val count: Int = renderer.pageCount

    suspend fun render(index: Int, targetWidth: Int): Bitmap? = withContext(Dispatchers.IO) {
        lock.withLock {
            if (closed) return@withLock null
            renderer.openPage(index).use { page ->
                val scale = targetWidth.toFloat() / page.width
                val bitmap = Bitmap.createBitmap(targetWidth, (page.height * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
                bitmap.eraseColor(AndroidColor.WHITE)
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                bitmap
            }
        }
    }

    fun close() {
        // a render in flight finishes under the lock before the renderer goes
        Thread {
            kotlinx.coroutines.runBlocking { lock.withLock { closed = true; renderer.close(); fd.close() } }
        }.start()
    }
}
