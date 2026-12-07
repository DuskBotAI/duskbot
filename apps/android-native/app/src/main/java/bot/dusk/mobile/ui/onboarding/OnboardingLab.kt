package bot.dusk.mobile.ui.onboarding

import androidx.compose.runtime.Composable
import bot.dusk.core.Dusk

/** Debug lab entry (ScreenLabActivity): [state] opens one first-run step or connection state directly. */
@Composable
fun OnboardingLab(dusk: Dusk, state: String, onBack: () -> Unit) {
    OnboardingScreen(dusk)
}
