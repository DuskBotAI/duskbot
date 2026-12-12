@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.onboarding

import androidx.compose.material3.LoadingIndicator
import android.util.Log
import androidx.annotation.OptIn
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.RoundIconButton
import bot.dusk.mobile.ui.onboarding.parts.StillMascot
import bot.dusk.mobile.ui.onboarding.parts.WorkingDots
import bot.dusk.mobile.ui.onboarding.parts.pressScale
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.BotColor
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.MascotInk
import com.google.mlkit.vision.barcode.BarcodeScanner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.util.concurrent.Executors

private val Seen = Color(0xFF7CE3B0)
private val Dim = Color(0xA306080E)

/**
 * The drawn QR scanner (design-spec 2.5): camera underneath, the screen dimmed outside a rounded square, four white
 * corners that spring in and turn green when a code is seen, a scan bar, the blue kit peeking over the top edge.
 */
@Composable
internal fun ScannerStep(busy: Boolean, onBack: () -> Unit, onCode: () -> Unit, onPaste: () -> Unit, onRead: (String) -> Unit) {
    val haptics = DuskTheme.haptics
    val reduce = rememberReduceMotion()
    var seen by remember { mutableStateOf(false) }
    var torch by remember { mutableStateOf(false) }
    var camera by remember { mutableStateOf<Camera?>(null) }
    var noCamera by remember { mutableStateOf(false) }
    val read by rememberUpdatedState(onRead)

    // a failed link lets the next code in
    LaunchedEffect(busy) { if (!busy) seen = false }

    // light status bar icons over the camera
    val view = androidx.compose.ui.platform.LocalView.current
    DisposableEffect(view) {
        val window = (view.context as? android.app.Activity)?.window
        val bars = window?.let { androidx.core.view.WindowCompat.getInsetsController(it, view) }
        val before = bars?.isAppearanceLightStatusBars
        bars?.isAppearanceLightStatusBars = false
        onDispose { if (before != null) bars.isAppearanceLightStatusBars = before }
    }

    Box(Modifier.fillMaxSize().background(Color(0xFF06080E))) {
        if (!noCamera) {
            CameraPreview(
                onCamera = { camera = it },
                onUnavailable = { noCamera = true },
                onCode = { raw ->
                    if (!seen) {
                        seen = true
                        haptics.play(Haptic.Medium)
                        read(raw)
                    }
                },
            )
        }
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val side = (maxWidth - 56.dp).coerceIn(240.dp, 360.dp)
            val top = maxHeight * 0.44f - side / 2
            Viewfinder(side, top, seen, reduce)
            // the kit peeks over the top edge, looking down
            val peek = 64.dp
            Box(Modifier.offset(x = (maxWidth - peek) / 2, y = top - peek * 0.62f)) {
                Box(Modifier.size(peek, peek * 0.62f).clip(androidx.compose.ui.graphics.RectangleShape)) {
                    StillMascot(MascotInk.getValue(BotColor.Blue), peek, happy = seen)
                }
            }
            if (noCamera) {
                Text(
                    "No camera here. Enter the code or paste the link instead.",
                    style = DuskType.body,
                    color = Color.White,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.offset(y = top + side / 2 - 24.dp).fillMaxWidth().padding(horizontal = 48.dp),
                )
            }
        }

        Row(Modifier.statusBarsPadding().fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            RoundIconButton(R.drawable.onb_ic_close, "Close", onBack, tint = Color.White, fill = Color.White.copy(alpha = 0.14f))
            if (camera?.cameraInfo?.hasFlashUnit() == true) {
                RoundIconButton(
                    if (torch) R.drawable.onb_ic_flashlight_on else R.drawable.onb_ic_flashlight_off,
                    "Flashlight",
                    {
                        torch = !torch
                        haptics.play(Haptic.Selection)
                        camera?.cameraControl?.enableTorch(torch)
                    },
                    tint = Color.White,
                    fill = Color.White.copy(alpha = if (torch) 0.32f else 0.14f),
                )
            }
        }

        BottomBlock(Modifier.align(Alignment.BottomCenter), reduce, onCode, onPaste)

        AnimatedVisibility(busy, enter = fadeIn(DuskMotion.fadeFast()), exit = fadeOut(DuskMotion.fadeFast())) {
            Box(Modifier.fillMaxSize().background(Color(0x8C0A0C14)), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    LoadingIndicator(Modifier.size(48.dp), color = Color.White)
                    Text("Linking", style = DuskType.buttonLabel, color = Color.White)
                }
            }
        }
    }
}

@Composable
private fun Viewfinder(side: androidx.compose.ui.unit.Dp, top: androidx.compose.ui.unit.Dp, seen: Boolean, reduce: Boolean) {
    val density = LocalDensity.current
    val scale = remember { Animatable(1.06f) }
    LaunchedEffect(Unit) { scale.animateTo(1f, DuskMotion.settle()) }
    LaunchedEffect(seen) { scale.animateTo(if (seen) 0.94f else 1f, DuskMotion.lively()) }
    val corner by animateColorAsState(if (seen) Seen else Color.White, tween(DuskMotion.fast, easing = DuskMotion.easeOutB), label = "corner")
    val sweep = rememberInfiniteTransition(label = "scan")
    val bar by sweep.animateFloat(0f, 1f, infiniteRepeatable(tween(2200, easing = CubicBezierEasing(0.45f, 0f, 0.55f, 1f)), RepeatMode.Reverse), label = "bar")
    val barAlpha by animateFloatAsState(if (seen || reduce) 0f else 1f, DuskMotion.fadeFast(), label = "barAlpha")
    Canvas(Modifier.fillMaxSize()) {
        val s = with(density) { side.toPx() }
        val left = (size.width - s) / 2
        val t = with(density) { top.toPx() }
        val r = with(density) { 44.dp.toPx() }
        val hole = Path().apply { addRoundRect(RoundRect(left, t, left + s, t + s, CornerRadius(r))) }
        clipPath(hole, ClipOp.Difference) { drawRect(Dim) }
        // scan bar inside the square
        if (barAlpha > 0f) {
            val h = with(density) { 64.dp.toPx() }
            val y = t + (s - h) * bar
            clipPath(hole) {
                drawRect(Brush.verticalGradient(listOf(Color.Transparent, Color.White.copy(alpha = 0.55f * barAlpha)), y, y + h), Offset(left, y), Size(s, h))
            }
        }
        // four corners, 64 long, 3.5 wide, radius 44, scaled about the centre
        val k = scale.value
        val cx = left + s / 2
        val cy = t + s / 2
        val half = s / 2 * k
        val arm = with(density) { 64.dp.toPx() }
        val rr = r * k
        val stroke = Stroke(with(density) { 3.5.dp.toPx() }, cap = StrokeCap.Round)
        for ((sx, sy) in listOf(-1f to -1f, 1f to -1f, -1f to 1f, 1f to 1f)) {
            val x0 = cx + sx * half
            val y0 = cy + sy * half
            val p = Path().apply {
                moveTo(x0, y0 - sy * arm)
                lineTo(x0, y0 - sy * rr)
                quadraticTo(x0, y0, x0 - sx * rr, y0)
                lineTo(x0 - sx * arm, y0)
            }
            drawPath(p, corner, style = stroke)
        }
    }
}

@Composable
private fun BottomBlock(modifier: Modifier, reduce: Boolean, onCode: () -> Unit, onPaste: () -> Unit) {
    val arrive = remember { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay(80)
        arrive.animateTo(1f, tween(DuskMotion.paced(220), easing = DuskMotion.easeOutB))
    }
    val density = LocalDensity.current
    Column(
        modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(start = 28.dp, end = 28.dp, bottom = 28.dp)
            .graphicsLayer { alpha = arrive.value; translationY = (1f - arrive.value) * with(density) { 8.dp.toPx() } },
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Scan the code on your computer", style = DuskType.buttonLabel.copy(fontSize = 19.sp, lineHeight = 24.sp, fontWeight = FontWeight(600)), color = Color.White, textAlign = TextAlign.Center)
        Text(
            "On your computer, open Settings › Phone and choose Scan a QR code.",
            style = DuskType.body.copy(fontSize = 15.sp, lineHeight = 24.sp),
            color = Color.White.copy(alpha = 0.65f),
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp),
        )
        Row(Modifier.padding(top = 20.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassCapsule("Enter a code", R.drawable.onb_ic_keyboard, onCode)
            GlassCapsule("Paste a link", R.drawable.onb_ic_content_paste, onPaste)
        }
    }
}

@Composable
private fun GlassCapsule(text: String, icon: Int, onClick: () -> Unit) {
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier
            .heightIn(min = DuskSize.touch)
            .pressScale(source)
            .clip(DuskTheme.shapes.capsule)
            .background(Color.White.copy(alpha = 0.14f))
            .clickable(source, ripple(color = Color.White), role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Icon(painterResource(icon), null, Modifier.size(18.dp), tint = Color.White)
        Text(text, style = DuskType.quietButton, color = Color.White)
    }
}

/** CameraX preview plus an ML Kit QR reader on the analysis stream; the first code read goes to [onCode]. */
@OptIn(ExperimentalGetImage::class)
@Composable
private fun CameraPreview(onCamera: (Camera) -> Unit, onUnavailable: () -> Unit, onCode: (String) -> Unit) {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val code by rememberUpdatedState(onCode)
    val view = remember { PreviewView(context).apply { scaleType = PreviewView.ScaleType.FILL_CENTER; implementationMode = PreviewView.ImplementationMode.COMPATIBLE } }
    val scanner: BarcodeScanner = remember { BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()) }
    val executor = remember { Executors.newSingleThreadExecutor() }
    DisposableEffect(owner) {
        val future = ProcessCameraProvider.getInstance(context)
        var provider: ProcessCameraProvider? = null
        future.addListener({
            val p = runCatching { future.get() }.getOrNull() ?: return@addListener onUnavailable()
            provider = p
            val preview = Preview.Builder().build().also { it.surfaceProvider = view.surfaceProvider }
            val analysis = ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
            analysis.setAnalyzer(executor) { proxy ->
                val media = proxy.image
                if (media == null) { proxy.close(); return@setAnalyzer }
                scanner.process(InputImage.fromMediaImage(media, proxy.imageInfo.rotationDegrees))
                    .addOnSuccessListener { codes -> codes.firstNotNullOfOrNull { it.rawValue }?.let { raw -> view.post { code(raw) } } }
                    .addOnCompleteListener { proxy.close() }
            }
            try {
                p.unbindAll()
                onCamera(p.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis))
            } catch (e: Exception) {
                Log.w("Dusk", "camera bind failed: ${e.javaClass.simpleName}")
                onUnavailable()
            }
        }, ContextCompat.getMainExecutor(context))
        onDispose {
            provider?.unbindAll()
            scanner.close()
            executor.shutdown()
        }
    }
    AndroidView({ view }, Modifier.fillMaxSize())
}
