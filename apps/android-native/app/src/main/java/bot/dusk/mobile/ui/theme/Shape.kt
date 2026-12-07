package bot.dusk.mobile.ui.theme

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Immutable
import androidx.compose.ui.unit.dp

/** Radii from design-spec §1.3. Nested corners are the outer radius minus the padding between them. */
@Immutable
object DuskShapes {
    val capsule = CircleShape
    val composer = RoundedCornerShape(24.dp)
    val bubble = RoundedCornerShape(20.dp)
    val longMessageMask = RoundedCornerShape(19.dp)
    val row = RoundedCornerShape(18.dp)
    val lifted = RoundedCornerShape(18.dp)
    val tile = RoundedCornerShape(20.dp)
    val listRow = RoundedCornerShape(18.dp)
    val field = RoundedCornerShape(16.dp)
    val groupedCard = RoundedCornerShape(16.dp)
    val menu = RoundedCornerShape(16.dp)
    val notice = RoundedCornerShape(14.dp)
    val codeBlock = RoundedCornerShape(14.dp)
    val codeBlockPlain = RoundedCornerShape(8.dp)
    val attachment = RoundedCornerShape(12.dp)
    val logoTile = RoundedCornerShape(11.dp)
    val sheet = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    val pageBehindSheet = RoundedCornerShape(14.dp)
    val viewfinder = RoundedCornerShape(44.dp)
}

internal val DuskMaterialShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(11.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),
)
