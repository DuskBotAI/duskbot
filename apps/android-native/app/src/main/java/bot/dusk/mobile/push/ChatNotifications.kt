package bot.dusk.mobile.push

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationChannelGroup
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.content.LocusIdCompat
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ProcessLifecycleOwner
import bot.dusk.core.Dusk
import bot.dusk.core.push.PushChannel
import bot.dusk.core.push.PushOffer
import bot.dusk.core.push.PushPayload
import bot.dusk.core.push.PushRules
import bot.dusk.mobile.MainActivity
import bot.dusk.mobile.R

/**
 * One conversation notification per chat (tag = threadId): the bot as a [Person] with its own face, each reply a line of
 * a MessagingStyle that grows while the chat stays unread, a conversation shortcut so it sits in the system's
 * conversation section, and the keys its kind offers ([PushOffer]). Reading the chat here or anywhere else takes it away.
 *
 * Security: every key is a PendingIntent to a component no other app can reach (exported=false), so only a press on
 * this app's own notification can approve, deny or reply.
 */
object ChatNotifications {
    /** The Capacitor app's id, so notifications it left behind are replaced, not doubled. */
    const val MESSAGE_ID = 7101
    const val REPLY_KEY = "dusk.reply"
    private const val NEW_MESSAGE = "New message"
    private const val KEPT_LINES = 6
    private const val AVATAR_PX = 192
    private const val CHANNEL_GROUP = "dusk_notifications"
    private const val SHOWN_IDS = "dusk.ids"

    @Volatile private var onScreen: String? = null

    /** A chat is on screen: its notification goes, and new ones for it stay quiet while the app is in front. */
    fun showing(context: Context, threadId: String) {
        onScreen = threadId
        cancel(context, threadId)
    }

    private fun reading(threadId: String) =
        onScreen == threadId && ProcessLifecycleOwner.get().lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)

    fun left(threadId: String) {
        if (onScreen == threadId) onScreen = null
    }

    fun cancel(context: Context, threadId: String) {
        context.getSystemService(NotificationManager::class.java)?.cancel(threadId, MESSAGE_ID)
    }

    /** Read on another device: a line that came after what was read keeps the notification. */
    fun read(context: Context, threadId: String, id: String) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val shown = existing(manager, threadId) ?: return
        if (PushRules.readClears(id, shown.ids)) manager.cancel(threadId, MESSAGE_ID)
    }

    /** The newest push each chat's notification shows, by chat. */
    fun shown(context: Context): Map<String, String> =
        ours(context.getSystemService(NotificationManager::class.java) ?: return emptyMap())
            .mapNotNull { one -> one.notification.ids.lastOrNull()?.let { one.tag to it } }.toMap()

    /** Draws [push] with its opened preview [body] (null: the place sent none, or it did not open). */
    @Synchronized
    fun show(context: Context, dusk: Dusk?, push: PushPayload, body: String?) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (push.isRead) return read(context, push.threadId, push.id)
        if (reading(push.threadId)) return
        if (!manager.areNotificationsEnabled()) return
        val old = existing(manager, push.threadId)
        val ids = PushRules.withLine(old?.ids.orEmpty(), push.id) ?: return
        ensureChannels(context)
        val bot = person(context, BotFaces.find(context, dusk, push.botId, push.botName))
        val style = old?.style ?: NotificationCompat.MessagingStyle(you())
        style.addMessage(NotificationCompat.MessagingStyle.Message(body ?: NEW_MESSAGE, System.currentTimeMillis(), bot))
        trim(style)
        manager.notify(push.threadId, MESSAGE_ID, build(context, dusk, push, style, ids, quiet = false).build())
    }

    /** After an inline reply: the reply shows under the bot's lines, or says it was not sent. */
    @Synchronized
    fun replied(context: Context, dusk: Dusk?, push: PushPayload, text: String, sent: Boolean) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val old = existing(manager, push.threadId)
        val style = old?.style ?: NotificationCompat.MessagingStyle(you())
        style.addMessage(NotificationCompat.MessagingStyle.Message(text, System.currentTimeMillis(), null as Person?))
        trim(style)
        val builder = build(context, dusk, push, style, old?.ids.orEmpty(), quiet = true)
        if (!sent) builder.setSubText("Not sent. Open the chat to try again")
        manager.notify(push.threadId, MESSAGE_ID, builder.build())
    }

    /** Approve or Deny did not go through: the notification comes back without its keys and says [why]. */
    @Synchronized
    fun undecided(context: Context, dusk: Dusk?, push: PushPayload, why: String) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        ensureChannels(context)
        // a newer line took the chat's notification meanwhile: leave it
        if (reading(push.threadId) || existing(manager, push.threadId) != null) return
        val bot = person(context, BotFaces.find(context, dusk, push.botId, push.botName))
        val style = NotificationCompat.MessagingStyle(you())
        style.addMessage(NotificationCompat.MessagingStyle.Message(why, System.currentTimeMillis(), bot))
        manager.notify(push.threadId, MESSAGE_ID, build(context, dusk, push.copy(requestId = null), style, listOf(push.id), quiet = true).build())
    }

    private fun build(
        context: Context, dusk: Dusk?, push: PushPayload, style: NotificationCompat.MessagingStyle, ids: List<String>, quiet: Boolean,
    ): NotificationCompat.Builder {
        val room = push.groupId != null
        val face = BotFaces.find(context, dusk, push.groupId ?: push.botId, push.botName.takeUnless { room })
        val channel = PushChannel.of(push.kind)
        style.setGroupConversation(room)
        if (room) style.setConversationTitle(face.name)
        val shortcut = conversationShortcut(context, push, face)
        val alert = channel == PushChannel.Alerts
        return NotificationCompat.Builder(context, channel.id)
            .setSmallIcon(BotFaces.statusIcon(context, face))
            .setColor(BotFaces.accent(face))
            .setStyle(style)
            .setCategory(if (alert) NotificationCompat.CATEGORY_STATUS else NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(if (alert) NotificationCompat.PRIORITY_DEFAULT else NotificationCompat.PRIORITY_HIGH)
            .setShortcutId(shortcut)
            .setLocusId(LocusIdCompat(shortcut))
            // its own group per bot, so the phone never folds two bots into one
            .setGroup("dusk.${if (room) "room" else "bot"}.${face.id}")
            .setAutoCancel(true)
            .setOnlyAlertOnce(quiet)
            .setContentIntent(openIntent(context, push))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(locked(context, channel, push, face))
            .setNumber(ids.size)
            .addExtras(Bundle().apply { putStringArrayList(SHOWN_IDS, ArrayList(ids)) })
            .apply { actions(context, push, face).forEach(::addAction) }
    }

    /** What a locked screen shows: who wrote, no words and no keys, so nobody can answer from a phone they cannot unlock. */
    private fun locked(context: Context, channel: PushChannel, push: PushPayload, face: BotFace) = NotificationCompat.Builder(context, channel.id)
        .setSmallIcon(BotFaces.statusIcon(context, face))
        .setColor(BotFaces.accent(face))
        .setContentTitle(face.name)
        .setContentText(if (channel == PushChannel.NeedsYou) "Needs you" else NEW_MESSAGE)
        .setCategory(NotificationCompat.CATEGORY_MESSAGE)
        .setContentIntent(openIntent(context, push))
        .build()

    private fun actions(context: Context, push: PushPayload, face: BotFace): List<NotificationCompat.Action> = when (PushOffer.of(push)) {
        PushOffer.Decide -> listOf(
            NotificationCompat.Action.Builder(R.drawable.chat_check, "Approve", decideIntent(context, push, allow = true)),
            NotificationCompat.Action.Builder(R.drawable.composer_close, "Deny", decideIntent(context, push, allow = false)),
        ).map { it.setShowsUserInterface(false).setAuthenticationRequired(true).build() }
        PushOffer.Answer -> listOf(NotificationCompat.Action.Builder(R.drawable.chat_reply, "Answer", openIntent(context, push)).build())
        PushOffer.Reply -> listOf(replyAction(context, push, face))
        null -> emptyList()
    }

    /** Before Android 12 the system runs a broadcast key on a locked phone; an activity makes it ask for the lock first. */
    private fun decideIntent(context: Context, push: PushPayload, allow: Boolean): PendingIntent {
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val broadcast = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
        val intent = Intent(context, if (broadcast) DecideReceiver::class.java else DecideActivity::class.java)
            .putExtras(extras(push)).putExtra(DecideWorker.ALLOW, allow)
            // one intent per question and answer, so a key can never carry another question's id
            .setIdentifier("${push.threadId}/${push.requestId}/$allow")
        return if (broadcast) PendingIntent.getBroadcast(context, 0, intent, flags)
        else PendingIntent.getActivity(context, 0, intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION), flags)
    }

    private fun replyAction(context: Context, push: PushPayload, face: BotFace): NotificationCompat.Action {
        val input = RemoteInput.Builder(REPLY_KEY).setLabel("Message ${face.name}").build()
        val intent = Intent(context, ReplyReceiver::class.java).putExtras(extras(push)).setIdentifier(push.threadId)
        // Android adds the typed words only to a mutable intent, which before Android 12 is one with neither flag
        val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
        val pending = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or mutable)
        return NotificationCompat.Action.Builder(R.drawable.chat_reply, "Reply", pending)
            .addRemoteInput(input)
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
            .setShowsUserInterface(false)
            .setAllowGeneratedReplies(true)
            .setAuthenticationRequired(true)
            .build()
    }

    private fun openIntent(context: Context, push: PushPayload): PendingIntent {
        val open = Intent(context, OpenChatActivity::class.java)
            .putExtras(extras(push))
            .setIdentifier(push.threadId)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
        return PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /**
     * The bot's long-lived shortcut (`bot:<id>`, the id the launcher shortcuts use), pushed before each notification so
     * the system files it under conversations even when the bot is not among the launcher's top few.
     */
    private fun conversationShortcut(context: Context, push: PushPayload, face: BotFace): String {
        val id = "bot:${face.id}"
        val link = android.net.Uri.parse(push.openLink())
        // no long label: the phone titles the notification with it
        val info = ShortcutInfoCompat.Builder(context, id)
            .setShortLabel(face.name)
            .setIcon(IconCompat.createWithAdaptiveBitmap(BotFaces.disc(context, face, 216, adaptive = true)))
            .setIntent(Intent(Intent.ACTION_VIEW, link, context, MainActivity::class.java))
            .setLongLived(true)
            .setLocusId(LocusIdCompat(id))
            .setPerson(person(context, face))
            .setCategories(setOf(android.content.pm.ShortcutInfo.SHORTCUT_CATEGORY_CONVERSATION))
            .build()
        runCatching { ShortcutManagerCompat.pushDynamicShortcut(context, info) }
        return id
    }

    // not setBot: Android files a chat with only bots in it as a plain alert and folds two of them into one
    private fun person(context: Context, face: BotFace): Person = Person.Builder()
        .setName(face.name)
        .setKey("bot:${face.id}")
        .setIcon(IconCompat.createWithBitmap(BotFaces.disc(context, face, AVATAR_PX)))
        .build()

    private fun you(): Person = Person.Builder().setName("You").build()

    private class Shown(val style: NotificationCompat.MessagingStyle?, val ids: List<String>)

    private val Notification.ids: List<String> get() = extras.getStringArrayList(SHOWN_IDS).orEmpty()

    private fun ours(manager: NotificationManager): List<StatusBarNotification> =
        manager.activeNotifications.filter { it.id == MESSAGE_ID && it.tag != null && it.notification != null }

    private fun existing(manager: NotificationManager, threadId: String): Shown? = ours(manager).firstOrNull { it.tag == threadId }
        ?.let { Shown(NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(it.notification), it.notification.ids) }

    private fun trim(style: NotificationCompat.MessagingStyle) {
        val lines = style.messages
        while (lines.size > KEPT_LINES) lines.removeAt(0)
    }

    fun ensureChannels(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannelGroup(NotificationChannelGroup(CHANNEL_GROUP, context.getString(R.string.app_name)))
        manager.createNotificationChannels(PushChannel.entries.map { one ->
            val importance = if (one == PushChannel.Alerts) NotificationManager.IMPORTANCE_DEFAULT else NotificationManager.IMPORTANCE_HIGH
            NotificationChannel(one.id, one.label, importance).apply { description = one.about; group = CHANNEL_GROUP }
        })
    }

    /** The push as string extras, so a tap or a reply can rebuild it with [PushPayload.parse]. */
    fun extras(push: PushPayload): Bundle = Bundle().apply {
        putString("dusk", "1")
        putString("kind", push.kind)
        putString("botId", push.botId)
        putString("threadId", push.threadId)
        putString("id", push.id)
        push.botName?.let { putString("botName", it) }
        push.environmentId?.let { putString("environmentId", it) }
        push.groupId?.let { putString("groupId", it) }
        push.requestId?.let { putString("requestId", it) }
    }

    fun payload(intent: Intent): PushPayload? {
        val bundle = intent.extras ?: return null
        return PushPayload.parse(bundle.keySet().mapNotNull { k -> bundle.getString(k)?.let { k to it } }.toMap())
    }
}
