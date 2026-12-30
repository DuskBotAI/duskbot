package bot.dusk.mobile.ui.sheets

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetState
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.onboarding.parts.RoundIconButton
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/** How tall a [DuskSheet] stands: [Fit] hugs its content, [Full] starts 10 under the status bar. */
enum class DuskSheetSize(internal val scrim: Float) { Fit(0.30f), Full(0.42f) }

/** A key in a sheet's header: a 44 round button with its glyph and spoken label. */
class DuskSheetKey(@DrawableRes val icon: Int, val label: String, val onClick: () -> Unit)

/** The sheet state every [DuskSheet] wants: open straight to its full height, no half stop. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun rememberDuskSheetState(): SheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

/** Slides the sheet away on its own motion, then runs [then] (dismiss, navigate, apply the pick). */
@OptIn(ExperimentalMaterial3Api::class)
fun SheetState.hideThen(scope: CoroutineScope, then: () -> Unit) {
    scope.launch { hide() }.invokeOnCompletion { then() }
}

/**
 * The house bottom sheet: the system modal sheet (drag, fling, predictive back, scrim, focus) drawn as glass with 28 top
 * corners, a 36 by 5 grabber, an optional header (17 semibold title, an optional detail line, a 44 key either side),
 * and the navigation bar's space kept under the content.
 *
 * [onDismiss] runs when the person drags it down, taps the scrim or goes back; to close it from a button, call
 * `state.hideThen(scope) { ... }` so it slides out before it leaves the composition.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DuskSheet(
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    state: SheetState = rememberDuskSheetState(),
    size: DuskSheetSize = DuskSheetSize.Fit,
    title: String? = null,
    detail: String? = null,
    leading: DuskSheetKey? = null,
    trailing: DuskSheetKey? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = DuskTheme.colors
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        modifier = if (size == DuskSheetSize.Full) modifier.windowInsetsPadding(WindowInsets.statusBars).padding(top = 10.dp) else modifier,
        sheetState = state,
        shape = DuskShapes.sheet,
        containerColor = Color.Transparent,
        contentColor = c.ink,
        tonalElevation = 0.dp,
        scrimColor = c.scrim.copy(alpha = size.scrim),
        dragHandle = null,
        contentWindowInsets = { WindowInsets(0) },
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .then(if (size == DuskSheetSize.Full) Modifier.fillMaxHeight() else Modifier)
                .duskGlass(DuskGlassStyle.Sheet, DuskShapes.sheet),
        ) {
            Box(Modifier.fillMaxWidth().padding(top = 8.dp), contentAlignment = Alignment.Center) {
                Box(Modifier.size(36.dp, 5.dp).background(c.ink.copy(alpha = 0.14f), DuskShapes.capsule))
            }
            if (title != null || leading != null || trailing != null) SheetHeader(title, detail, leading, trailing)
            else Spacer(Modifier.height(12.dp))
            content()
            Spacer(Modifier.height(16.dp))
            Spacer(Modifier.windowInsetsBottomHeight(WindowInsets.navigationBars))
        }
    }
}

@Composable
private fun SheetHeader(title: String?, detail: String?, leading: DuskSheetKey?, trailing: DuskSheetKey?) {
    val c = DuskTheme.colors
    Box(Modifier.fillMaxWidth().heightIn(min = DuskSize.sheetHeader).padding(horizontal = 8.dp, vertical = 4.dp), contentAlignment = Alignment.Center) {
        if (leading != null) {
            RoundIconButton(leading.icon, leading.label, leading.onClick, Modifier.align(Alignment.CenterStart), fill = Color.Transparent)
        }
        if (title != null) {
            Column(Modifier.padding(horizontal = 52.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(title, style = DuskType.sheetTitle, color = c.ink, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.semantics { heading() })
                if (detail != null) Text(detail, style = DuskType.detail, color = c.inkSecondary, textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        if (trailing != null) {
            RoundIconButton(trailing.icon, trailing.label, trailing.onClick, Modifier.align(Alignment.CenterEnd), fill = c.ink.copy(alpha = 0.06f))
        }
    }
}

/** The close key most sheets put top right. */
fun closeKey(onClose: () -> Unit) = DuskSheetKey(R.drawable.onb_ic_close, "Close", onClose)
