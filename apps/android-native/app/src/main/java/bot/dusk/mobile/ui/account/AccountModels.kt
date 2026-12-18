package bot.dusk.mobile.ui.account

import bot.dusk.core.account.Account

/** A signed-in account as the screens show it. */
data class AccountGrant(val account: Account)

/** Why an account step did not end signed in; each has its one sentence (design-spec 2.2). */
sealed class AccountFailure(override val message: String) : Exception(message) {
    data object InvalidEmail : AccountFailure("Enter an email address like name@example.com.")
    data object RateLimited : AccountFailure("Too many codes were asked for just now. Wait a minute, then try again.")
    class WrongCode(val triesLeft: Int) : AccountFailure(
        if (triesLeft == 1) "That code isn't right. 1 try left." else "That code isn't right. $triesLeft tries left.",
    )
    data object Expired : AccountFailure("That code can't be used any more. Send a new one.")
    data object SignupClosed : AccountFailure("New cloud accounts aren't available yet.")
    data object DeviceLimit : AccountFailure("This account has too many computers signed in. Sign one out on your plan page, then try again.")
    data object Sso : AccountFailure("Your organization uses single sign-on.")
    data object TwoFactor : AccountFailure("This account uses two-step verification, so it signs in through your browser.")
    data object Browser : AccountFailure("dusk cloud signs this app in through your browser.")
    data object Failed : AccountFailure("Couldn't reach dusk cloud. Check your connection and try again.")
    data object Canceled : AccountFailure("Sign-in was canceled. Try again when you are ready.")
    data object BrowserFailed : AccountFailure("Browser sign-in failed. Please try again.")
    data object BrowserExpired : AccountFailure("This sign-in expired. Please start again.")
    data object ProviderUnavailable : AccountFailure("This sign-in provider is unavailable. Try another way.")
    data object IdentityTaken : AccountFailure("This identity belongs to another account. Try another way.")
    data object NoBrowser : AccountFailure("Browser sign-in failed. Please try again.")
}
