package bot.dusk.core.account

import bot.dusk.core.pairing.PairingInput
import kotlinx.coroutines.delay

/** A dusk cloud's pairing grant through the account; an asleep primary cloud is woken and asked again until it answers. */
object CloudPairing {
    const val WAKE_POLL_MS = 3_000L
    const val WAKE_TRIES = 40

    /** The wake route answers only for the account's primary cloud, so another asleep one is reported asleep at once.
     * Cancelling the calling coroutine stops the wait. */
    suspend fun pair(
        account: CloudPairer,
        cloud: AccountCloud,
        onWaking: () -> Unit = {},
        accountId: String? = null,
        tries: Int = WAKE_TRIES,
        wait: suspend (Long) -> Unit = { delay(it) },
    ): CloudPair {
        var result = account.pairCloud(cloud, accountId)
        if (result != CloudPair.Asleep || !cloud.primary) return result
        onWaking()
        if (!account.wakeCloud(accountId)) return result
        var left = tries
        while (left > 0 && result == CloudPair.Asleep) {
            wait(WAKE_POLL_MS)
            result = account.pairCloud(cloud, accountId)
            left--
        }
        return result
    }

    /** The grant as the legacy pairing input `Pairing.pairLegacy` redeems at `POST {origin}/api/pair`. */
    fun legacyInput(cloudName: String, grant: CloudPairGrant): PairingInput.Legacy =
        PairingInput.Legacy(grant.origin, null, grant.code.replace("-", ""), cloudName)
}
