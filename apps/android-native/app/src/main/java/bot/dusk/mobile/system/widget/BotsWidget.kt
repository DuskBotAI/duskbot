package bot.dusk.mobile.system.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider as GlanceColor
import bot.dusk.mobile.R
import bot.dusk.mobile.system.Launches
import bot.dusk.mobile.system.RecentBot
import bot.dusk.mobile.system.RecentBots
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.LightDuskColors
import bot.dusk.mobile.ui.theme.identity

/**
 * The home list carried onto the home screen: each recent bot as its swatch, name and last line. A row opens the
 * chat; its Message key opens the same chat with the composer focused. At its smallest it is the pinned tiles alone.
 */
class BotsWidget : GlanceAppWidget() {
    override val sizeMode = SizeMode.Responsive(setOf(TILES, LIST))

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val bots = RecentBots.read(context)
        provideContent { Content(bots) }
    }

    @Composable
    private fun Content(bots: List<RecentBot>) {
        val context = LocalContext.current
        val wide = LocalSize.current.width >= LIST.width
        Box(
            GlanceModifier.fillMaxSize().background(Tokens.app).cornerRadius(android.R.dimen.system_app_widget_background_radius)
                .padding(Pad),
            contentAlignment = if (bots.isEmpty() || !wide) Alignment.Center else Alignment.TopStart,
        ) {
            when {
                bots.isEmpty() -> Empty(open(context, Launches.newChatLink()))
                wide -> LazyColumn(GlanceModifier.fillMaxSize()) {
                    items(bots.take(MAX_ROWS), itemId = { it.id.hashCode().toLong() }) { bot -> BotRow(bot) }
                }
                else -> Tiles(bots.take(4))
            }
        }
    }

    @Composable
    private fun BotRow(bot: RecentBot) {
        val context = LocalContext.current
        Row(
            GlanceModifier.fillMaxWidth().height(RowHeight).cornerRadius(android.R.dimen.system_app_widget_inner_radius)
                .clickable(open(context, Launches.openLink(bot.id, bot.threadId)))
                .padding(horizontal = RowInset),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Swatch(bot, SwatchSize)
            Spacer(GlanceModifier.width(12.dp))
            Column(GlanceModifier.defaultWeight()) {
                Text(bot.name, maxLines = 1, style = TextStyle(color = Tokens.ink, fontSize = 15.sp, fontWeight = FontWeight.Medium))
                Text(bot.preview, maxLines = 1, style = TextStyle(color = Tokens.inkSecondary, fontSize = 13.sp))
            }
            Spacer(GlanceModifier.width(8.dp))
            Box(
                GlanceModifier.size(KeySize).background(ImageProvider(R.drawable.widget_disc), colorFilter = ColorFilter.tint(Tokens.key))
                    .clickable(open(context, Launches.openLink(bot.id, bot.threadId, compose = true)))
                    .semantics { contentDescription = "Message ${bot.name}" },
                contentAlignment = Alignment.Center,
            ) {
                Image(ImageProvider(R.drawable.home_edit_square), contentDescription = null, colorFilter = ColorFilter.tint(Tokens.ink), modifier = GlanceModifier.size(18.dp))
            }
        }
    }

    @Composable
    private fun Tiles(bots: List<RecentBot>) {
        val context = LocalContext.current
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            bots.chunked(2).forEachIndexed { i, pair ->
                if (i > 0) Spacer(GlanceModifier.height(TileGap))
                Row {
                    pair.forEachIndexed { j, bot ->
                        if (j > 0) Spacer(GlanceModifier.width(TileGap))
                        Box(
                            GlanceModifier.clickable(open(context, Launches.openLink(bot.id, bot.threadId)))
                                .semantics { contentDescription = "Open ${bot.name}" },
                        ) { Swatch(bot, TileSize) }
                    }
                }
            }
        }
    }

    @Composable
    private fun Swatch(bot: RecentBot, size: androidx.compose.ui.unit.Dp) {
        val light = LightDuskColors.identity(bot.color)
        val dark = DarkDuskColors.identity(bot.color)
        Box(
            GlanceModifier.size(size).background(ImageProvider(R.drawable.widget_disc), colorFilter = ColorFilter.tint(ColorProvider(light.bubble, dark.bubble))),
            contentAlignment = Alignment.Center,
        ) {
            Text(bot.initial, style = TextStyle(color = ColorProvider(light.ink, dark.ink), fontSize = (size.value * 0.4f).sp))
        }
    }

    @Composable
    private fun Empty(action: Action) {
        Column(GlanceModifier.fillMaxSize().clickable(action), verticalAlignment = Alignment.CenterVertically, horizontalAlignment = Alignment.CenterHorizontally) {
            Text("No bots yet", style = TextStyle(color = Tokens.ink, fontSize = 15.sp, fontWeight = FontWeight.Medium))
            Spacer(GlanceModifier.height(2.dp))
            Text("Link this phone in dusk bot to see them here", maxLines = 2, style = TextStyle(color = Tokens.inkSecondary, fontSize = 13.sp))
        }
    }

    private fun open(context: Context, link: android.net.Uri): Action = actionStartActivity(Launches.view(context, link))

    private object Tokens {
        val app: GlanceColor = ColorProvider(LightDuskColors.app, DarkDuskColors.app)
        val ink: GlanceColor = ColorProvider(LightDuskColors.ink, DarkDuskColors.ink)
        val inkSecondary: GlanceColor = ColorProvider(LightDuskColors.inkSecondary, DarkDuskColors.inkSecondary)
        // opaque: a translucent tint loses its alpha in the night variant of a widget image
        val key: GlanceColor = ColorProvider(LightDuskColors.card, DarkDuskColors.card)
    }

    companion object {
        private val TILES = DpSize(110.dp, 110.dp)
        private val LIST = DpSize(220.dp, 110.dp)
        private const val MAX_ROWS = 8
        private val Pad = 8.dp
        private val RowHeight = 60.dp
        private val RowInset = 8.dp
        private val SwatchSize = 40.dp
        private val KeySize = 36.dp
        private val TileSize = 44.dp
        private val TileGap = 10.dp

        suspend fun refresh(context: Context) {
            runCatching { BotsWidget().updateAll(context) }
        }
    }
}

class BotsWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = BotsWidget()
}
