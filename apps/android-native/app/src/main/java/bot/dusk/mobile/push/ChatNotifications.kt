package bot.dusk.mobile.push

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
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
import bot.dusk.core.push.PushPayload
import bot.dusk.mobile.MainActivity
import bot.dusk.mobile.R

/**
 * One conversation notification per chat (tag = threadId): the bot as a [Person] in its own colour, each reply a line of
 * a MessagingStyle that grows while the chat stays unread, a conversation shortcut so it sits in the system's
 * conversation section, and an inline Reply. Reading the chat here or anywhere else takes it away.
 */
object ChatNotifications {
    /** The Capacitor app's channel and id, so notifications it left behind are replaced, not doubled. */
    const val CHANNEL = "messages"
    const val MESSAGE_ID = 7101
    const val REPLY_KEY = "dusk.reply"
    private const val NEW_MESSAGE = "New message"
    private const val KEPT_LINES = 6
    private const val AVATAR_PX = 128

    @Volatile private var onScreen: String? = null

    /** A chat is on screen: its notification goes, and new ones for it stay quiet while the app is in front. */
    fun showing(context: Context, threadId: String) {
        onScreen = threadId
        cancel(context, threadId)
    }

    fun left(threadId: String) {
        if (onScreen == threadId) onScreen = null
    }

    fun cancel(context: Context, threadId: String) {
        context.getSystemService(NotificationManager::class.java)?.cancel(threadId, MESSAGE_ID)
    }

    /** Draws [push] with its opened preview [body] (null: the place sent none, or it did not open). */
    fun show(context: Context, dusk: Dusk?, push: PushPayload, body: String?) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (push.isRead) return cancel(context, push.threadId)
        if (onScreen == push.threadId && ProcessLifecycleOwner.get().lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) return
        if (!manager.areNotificationsEnabled()) return
        ensureChannel(context)
        val face = BotFaces.find(context, dusk, push.groupId ?: push.botId, push.botName)
        val bot = person(context, face)
        val style = existing(manager, push.threadId) ?: NotificationCompat.MessagingStyle(you())
        style.addMessage(NotificationCompat.MessagingStyle.Message(body ?: NEW_MESSAGE, System.currentTimeMillis(), bot))
        trim(style)
        manager.notify(push.threadId, MESSAGE_ID, build(context, push, face, style, quiet = false).build())
    }

    /** After an inline reply: the reply shows under the bot's lines, or says it was not sent. */
    fun replied(context: Context, dusk: Dusk?, push: PushPayload, text: String, sent: Boolean) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val face = BotFaces.find(context, dusk, push.groupId ?: push.botId, push.botName)
        val style = existing(manager, push.threadId) ?: NotificationCompat.MessagingStyle(you())
        style.addMessage(NotificationCompat.MessagingStyle.Message(text, System.currentTimeMillis(), null as Person?))
        trim(style)
        val builder = build(context, push, face, style, quiet = true)
        if (!sent) builder.setSubText("Not sent. Open the chat to try again")
        manager.notify(push.threadId, MESSAGE_ID, builder.build())
    }

    private fun build(context: Context, push: PushPayload, face: BotFace, style: NotificationCompat.MessagingStyle, quiet: Boolean): NotificationCompat.Builder {
        val room = push.groupId != null
        style.setGroupConversation(room)
        if (room) style.setConversationTitle(face.name)
        val shortcut = conversationShortcut(context, push, face)
        return NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_duskbot)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setShortcutId(shortcut)
            .setLocusId(LocusIdCompat(shortcut))
            .setAutoCancel(true)
            .setOnlyAlertOnce(quiet)
            .setContentIntent(openIntent(context, push))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(locked(context, push, face))
            .apply { push.badge?.let(::setNumber) }
            .apply { replyAction(context, push, face)?.let(::addAction) }
    }

    /** What a locked screen shows: who wrote, no words and no Reply, so nobody can answer from a phone they cannot unlock. */
    private fun locked(context: Context, push: PushPayload, face: BotFace) = NotificationCompat.Builder(context, CHANNEL)
        .setSmallIcon(R.drawable.ic_stat_duskbot)
        .setContentTitle(face.name)
        .setContentText(NEW_MESSAGE)
        .setCategory(NotificationCompat.CATEGORY_MESSAGE)
        .setContentIntent(openIntent(context, push))
        .build()

    /** Reply answers a bot's question through its card, and otherwise sends a message to the chat. Rooms and approvals open the chat. */
    private fun replyAction(context: Context, push: PushPayload, face: BotFace): NotificationCompat.Action? {
        val answers = push.kind == "question" && push.requestId != null
        if (push.groupId != null || push.kind == "approval" || push.botId.isEmpty()) return null
        val input = RemoteInput.Builder(REPLY_KEY).setLabel(if (answers) "Answer ${face.name}" else "Message ${face.name}").build()
        val intent = Intent(context, ReplyReceiver::class.java).putExtras(extras(push))
        val pending = PendingIntent.getBroadcast(
            context, push.threadId.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
        )
        return NotificationCompat.Action.Builder(R.drawable.chat_reply, if (answers) "Answer" else "Reply", pending)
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
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
        return PendingIntent.getActivity(context, push.threadId.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /**
     * The bot's long-lived shortcut (`bot:<id>`, the id the launcher shortcuts use), pushed before each notification so
     * the system files it under conversations even when the bot is not among the launcher's top few.
     */
    private fun conversationShortcut(context: Context, push: PushPayload, face: BotFace): String {
        val id = "bot:${face.id}"
        val link = android.net.Uri.parse(push.openLink())
        val info = ShortcutInfoCompat.Builder(context, id)
            .setShortLabel(face.name)
            .setLongLabel("Message ${face.name}")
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

    private fun person(context: Context, face: BotFace): Person = Person.Builder()
        .setName(face.name)
        .setKey("bot:${face.id}")
        .setBot(true)
        .setIcon(IconCompat.createWithBitmap(BotFaces.disc(context, face, AVATAR_PX)))
        .build()

    private fun you(): Person = Person.Builder().setName("You").build()

    private fun existing(manager: NotificationManager, threadId: String): NotificationCompat.MessagingStyle? =
        manager.activeNotifications.firstOrNull { it.tag == threadId && it.id == MESSAGE_ID }
            ?.let { NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(it.notification) }

    private fun trim(style: NotificationCompat.MessagingStyle) {
        val lines = style.messages
        while (lines.size > KEPT_LINES) lines.removeAt(0)
    }

    fun ensureChannel(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL) != null) return
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "Messages", NotificationManager.IMPORTANCE_HIGH))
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
