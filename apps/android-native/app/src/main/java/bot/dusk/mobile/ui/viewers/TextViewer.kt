package bot.dusk.mobile.ui.viewers

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.ui.chat.ReplyMarkdown
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/** A Markdown file drawn the way a reply is, or a plain text file at the chat's reading size; both selectable. */
@Composable
internal fun BoxScope.TextFile(file: File, markdown: Boolean) {
    val c = chatColors
    val context = LocalContext.current
    val text by produceState<String?>(null, file) { value = withContext(Dispatchers.IO) { file.readTextOrNull() } ?: TOO_BIG }
    val body = text ?: return
    if (body == TOO_BIG) {
        Text(
            "This file is too long to show here. Share it to read it in another app.",
            style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, color = c.ink, textAlign = TextAlign.Center),
            modifier = Modifier.align(Alignment.Center).padding(horizontal = 40.dp),
        )
        return
    }
    Box(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState())
            .windowInsetsPadding(WindowInsets.statusBars).padding(top = 60.dp)
            .windowInsetsPadding(WindowInsets.navigationBars)
            .padding(start = ChatDims.side, end = ChatDims.side, bottom = 24.dp),
    ) {
        if (markdown) {
            SelectionContainer { ReplyMarkdown(body, onCopy = { copy(context, it) }) }
        } else {
            SelectionContainer { Text(body, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 22.sp, color = c.ink)) }
        }
    }
}

private fun copy(context: Context, text: String) {
    context.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("dusk bot", text))
}

private const val TOO_BIG = "\u0000too-big"
