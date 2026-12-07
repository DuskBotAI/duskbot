package bot.dusk.mobile.ui.shell

import androidx.compose.material3.adaptive.ExperimentalMaterial3AdaptiveApi
import androidx.compose.material3.adaptive.currentWindowAdaptiveInfoV2
import androidx.compose.material3.adaptive.layout.HingePolicy
import androidx.compose.material3.adaptive.layout.PaneScaffoldDirective
import androidx.compose.material3.adaptive.layout.calculatePaneScaffoldDirectiveWithTwoPanesOnMediumWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf

/**
 * How the window is split. Two panes from 600dp (a book-posture foldable or a small tablet in portrait counts), and a
 * separating hinge (FoldingFeature, read through the adaptive posture) is always kept between panes, never under one.
 */
@OptIn(ExperimentalMaterial3AdaptiveApi::class)
@Composable
fun rememberPaneDirective(): PaneScaffoldDirective =
    calculatePaneScaffoldDirectiveWithTwoPanesOnMediumWidth(currentWindowAdaptiveInfoV2(), verticalHingePolicy = HingePolicy.AlwaysAvoid)

/** True while home and a chat share the window. */
val LocalTwoPane = compositionLocalOf { false }
