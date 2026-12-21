package com.kliq.manager.ui.brand

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.min
import androidx.compose.ui.unit.sp
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlin.math.max

/* ======================= Desenho do símbolo e do lettering ======================= */

/** As quatro peças do símbolo: cor, ponta A, ponta B (viewBox 0 0 100 100) */
data class Piece(val color: Color, val a: Offset, val b: Offset)

val PIECES_DARK = listOf(
    Piece(Kliq.Lima, Offset(18f, 18f), Offset(50f, 18f)),
    Piece(Kliq.Folha, Offset(82f, 18f), Offset(82f, 50f)),
    Piece(Kliq.FolhaSimbolo, Offset(82f, 82f), Offset(50f, 82f)),
    Piece(Kliq.SalviaClara, Offset(18f, 82f), Offset(18f, 50f)),
)

/** Versão para fundo claro (ilustração do login e logo colorido) */
val PIECES_LIGHT = listOf(
    Piece(Kliq.Lima, Offset(18f, 18f), Offset(50f, 18f)),
    Piece(Kliq.Folha, Offset(82f, 18f), Offset(82f, 50f)),
    Piece(Kliq.Floresta, Offset(82f, 82f), Offset(50f, 82f)),
    Piece(Kliq.Ardosia, Offset(18f, 82f), Offset(18f, 50f)),
)

/** Uma peça (linha grossa com as pontas redondas), em unidades do viewBox 100×100 */
fun DrawScope.drawPiece(p: Piece, alpha: Float = 1f) {
    drawLine(p.color, p.a, p.b, strokeWidth = 15f, cap = StrokeCap.Round, alpha = alpha)
    drawCircle(p.color, 12f, p.a, alpha = alpha)
    drawCircle(p.color, 12f, p.b, alpha = alpha)
}

private val LETTER_PATHS = listOf("M12 12V90", "M14 68C26 62 36 52 44 40", "M27 57C34 68 40 79 45 90", "M68 12V74C68 85 73 90 82 90", "M106 52V90")
private const val Q_BODY = "M172 46V110C172 117 176 120 182 120"

private fun parse(d: String): Path = PathParser().parsePathString(d).toPath()

/** Desenha o símbolo + "kliq" no viewBox do logo (0 0 314 128), já escalado */
private fun DrawScope.drawLogo(letters: Color, pieces: List<Piece>, core: Color) {
    translate(0f, 5f) {
        scale(.92f, .92f, pivot = Offset.Zero) {
            pieces.forEach { drawPiece(it) }
            drawCircle(core, 12f, Offset(50f, 50f))
        }
    }
    translate(120f, 0f) {
        val stroke = Stroke(14f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        LETTER_PATHS.forEach { drawPath(parse(it), letters, style = stroke) }
        drawCircle(letters, 22f, Offset(150f, 67f), style = stroke)
        drawPath(parse(Q_BODY), letters, style = stroke)
        drawCircle(Kliq.Lima, 9f, Offset(106f, 24f))
    }
}

/**
 * Logotipo "kliq manager".
 * [onDark]: lettering branco e peças da versão escura; senão lettering noite e peças da versão colorida.
 */
@Composable
fun KliqLogo(modifier: Modifier = Modifier, height: Dp = 32.dp, onDark: Boolean = true, product: String? = "manager") {
    val letters = if (onDark) Color.White else Kliq.Noite
    Box(modifier.semantics { contentDescription = "kliq${product?.let { " $it" } ?: ""}" }) {
        androidx.compose.foundation.layout.Row(verticalAlignment = Alignment.CenterVertically) {
            Canvas(Modifier.height(height).aspectRatio(314f / 128f)) {
                val s = size.height / 128f
                scale(s, s, pivot = Offset.Zero) {
                    drawLogo(letters, if (onDark) PIECES_DARK else PIECES_LIGHT, if (onDark) Color.White else Kliq.Noite)
                }
            }
            if (product != null) {
                Text(
                    product,
                    Modifier.padding(start = height * .14f),
                    fontFamily = Sora,
                    fontWeight = FontWeight.Light,
                    fontSize = (height.value * .62f).sp,
                    color = if (onDark) Kliq.SalviaClara else Kliq.Ardosia,
                )
            }
        }
    }
}

/** Só o símbolo (página não encontrada, slides) */
@Composable
fun KliqSymbol(modifier: Modifier = Modifier, onDark: Boolean = false) {
    Canvas(modifier.aspectRatio(1f)) {
        val s = size.width / 100f
        scale(s, s, pivot = Offset.Zero) {
            (if (onDark) PIECES_DARK else PIECES_LIGHT).forEach { drawPiece(it) }
            drawCircle(if (onDark) Color.White else Kliq.Noite, 12f, Offset(50f, 50f))
        }
    }
}

/* ======================= Abertura da marca (BrandIntro) ======================= */

/** Tempo (ms) até a cortina começar a subir */
const val BRAND_INTRO_HOLD = 3400
private const val CURTAIN_MS = 1100

private val SNAP = CubicBezierEasing(.34f, 1.56f, .64f, 1f)
private val POP = CubicBezierEasing(.3f, 1.7f, .5f, 1f)
private val DRAW = CubicBezierEasing(.65f, 0f, .35f, 1f)
private val QEASE = CubicBezierEasing(.5f, 0f, .2f, 1f)
private val BUMP = CubicBezierEasing(.3f, 1.6f, .5f, 1f)
private val DOT = CubicBezierEasing(.3f, 1.8f, .5f, 1f)
private val RING = CubicBezierEasing(.2f, .8f, .2f, 1f)
private val OUT = CubicBezierEasing(.76f, 0f, .24f, 1f)
private val KLIQ = CubicBezierEasing(.16f, 1f, .3f, 1f)
private val EASE = CubicBezierEasing(.25f, .1f, .25f, 1f)
private val EASE_OUT = CubicBezierEasing(0f, 0f, .58f, 1f)

/** Progresso 0..1 de uma animação que começa em [delay] e dura [dur] (ms) */
private fun seg(time: Float, delay: Int, dur: Int, easing: Easing = LinearEasing): Float =
    easing.transform(((time - delay) / dur).coerceIn(0f, 1f))

private fun lerp(a: Float, b: Float, p: Float) = a + (b - a) * p

/** Keyframes como no CSS: cada trecho usa a mesma curva */
private class Frame(val at: Float, val v: FloatArray)

private fun keyframes(time: Float, delay: Int, dur: Int, easing: Easing, frames: List<Frame>): FloatArray {
    val p = ((time - delay) / dur).coerceIn(0f, 1f)
    if (time < delay) return frames.first().v
    val i = frames.indexOfLast { it.at <= p }.coerceAtMost(frames.size - 2)
    val a = frames[i]
    val b = frames[i + 1]
    val local = easing.transform(((p - a.at) / (b.at - a.at)).coerceIn(0f, 1f))
    return FloatArray(a.v.size) { k -> lerp(a.v[k], b.v[k], local) }
}

// o "q": x, y, rotação, escala, opacidade
private val Q_FRAMES = listOf(
    Frame(0f, floatArrayOf(170f, -40f, 34f, .9f, 0f)),
    Frame(.12f, floatArrayOf(158f, -34f, 30f, 1f, 1f)),
    Frame(.40f, floatArrayOf(78f, -10f, 16f, 1f, 1f)),
    Frame(.60f, floatArrayOf(106f, -4f, 22f, 1f, 1f)), // recua (antecipação)
    Frame(.78f, floatArrayOf(-10f, 0f, -5f, 1f, 1f)), // clique! passa do ponto
    Frame(.89f, floatArrayOf(4f, 0f, 1.5f, 1f, 1f)),
    Frame(1f, floatArrayOf(0f, 0f, 0f, 1f, 1f)),
)

// "clique!": y, escala, opacidade
private val CLICK_FRAMES = listOf(
    Frame(0f, floatArrayOf(8f, .7f, 0f)),
    Frame(.25f, floatArrayOf(-4f, 1.08f, 1f)),
    Frame(.40f, floatArrayOf(0f, 1f, 1f)),
    Frame(.80f, floatArrayOf(-4f, 1f, 1f)),
    Frame(1f, floatArrayOf(-10f, 1f, 0f)),
)

/**
 * Abertura padrão da marca Kliq — a mesma coreografia do site (≈3,4 s):
 *  1. As quatro peças do símbolo se encaixam em volta do centro.
 *  2. O lettering "kli" é desenhado; o "q" aparece flutuando fora da palavra.
 *  3. O "q" se aproxima, recua e dispara até se encaixar.
 *  4. No encontro: brilho verde, anel, faíscas e o "clique!".
 *  5. O nome do produto sobe embaixo do logotipo, seguido da assinatura.
 *  6. Cortina noite + lima sobe e revela a tela.
 * Mantida com movimento reduzido (é curta, roda uma vez e não tem loop), como no site.
 */
@Composable
fun BrandIntro(product: String? = "manager", tagline: String = t("Aqui, todas as suas peças se encaixam."), onReveal: () -> Unit, onDone: () -> Unit) {
    var time by remember { mutableFloatStateOf(0f) }
    val reveal by rememberUpdatedState(onReveal)
    val done by rememberUpdatedState(onDone)

    LaunchedEffect(Unit) {
        val start = androidx.compose.runtime.withFrameMillis { it }
        var revealed = false
        while (true) {
            val now = androidx.compose.runtime.withFrameMillis { it }
            time = (now - start).toFloat()
            if (!revealed && time >= BRAND_INTRO_HOLD) { revealed = true; reveal() }
            if (time >= BRAND_INTRO_HOLD + CURTAIN_MS) { done(); break }
        }
    }

    val paths = remember { LETTER_PATHS.map(::parse) }
    val qBody = remember { parse(Q_BODY) }
    val outT = time - BRAND_INTRO_HOLD

    BoxWithConstraints(
        Modifier.fillMaxSize().semantics { contentDescription = t("Carregando {name}", "name" to "kliq${product?.let { " $it" } ?: ""}") },
        contentAlignment = Alignment.Center,
    ) {
        // Cortina: camada lima por baixo, noite por cima; as duas sobem com a borda inferior arredondada
        Canvas(Modifier.fillMaxSize()) {
            fun curtain(color: Color, p: Float) {
                val y = -size.height * p
                val path = Path().apply {
                    addRoundRect(RoundRect(0f, y, size.width, y + size.height, CornerRadius.Zero, CornerRadius.Zero,
                        CornerRadius(size.width * .5f * p, size.height * .12f * p), CornerRadius(size.width * .5f * p, size.height * .12f * p)))
                }
                drawPath(path, color)
            }
            curtain(Kliq.Lima, seg(outT, 140, 900, OUT))
            val pDark = seg(outT, 0, 900, OUT)
            curtain(Kliq.Noite, pDark)
            // grade e brilho acompanham a camada escura
            translate(0f, -size.height * pDark) {
                val step = 56.dp.toPx()
                val center = Offset(size.width / 2, size.height / 2)
                val maxR = max(size.width, size.height) * .75f
                var x = 0f
                while (x < size.width) {
                    drawLine(Brush.radialGradient(listOf(Color(0x14FFFFFF), Color.Transparent), center, maxR), Offset(x, 0f), Offset(x, size.height), 1f)
                    x += step
                }
                var yy = 0f
                while (yy < size.height) {
                    drawLine(Brush.radialGradient(listOf(Color(0x14FFFFFF), Color.Transparent), center, maxR), Offset(0f, yy), Offset(size.width, yy), 1f)
                    yy += step
                }
                drawCircle(Brush.radialGradient(listOf(Color(0x52195609), Color.Transparent), center, 300.dp.toPx()), 300.dp.toPx(), center)
            }
        }

        val maxW = maxWidth
        // Palco: logo, "clique!", produto e assinatura
        val stageOut = seg(outT, 0, 600, OUT)
        val density = LocalDensity.current
        Column(
            Modifier.graphicsLayer {
                translationY = with(density) { (-60).dp.toPx() } * stageOut
                scaleX = 1f - .06f * stageOut
                scaleY = 1f - .06f * stageOut
                alpha = 1f - stageOut
            },
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            val lockW = min(540.dp, maxW * .8f)
            Box(Modifier.width(lockW)) {
                Canvas(Modifier.fillMaxWidth().aspectRatio(344f / 188f)) {
                    val s = size.width / 344f
                    // brilho verde centrado no ponto de encaixe do "q"
                    val fl = keyframes(time, 1760, 1000, EASE_OUT, listOf(Frame(0f, floatArrayOf(0f, .6f)), Frame(.15f, floatArrayOf(1f, 1f)), Frame(1f, floatArrayOf(0f, 1.15f))))
                    if (fl[0] > 0f) {
                        val c = Offset(size.width * .76f, size.height * .52f)
                        val r = 340.dp.toPx() * fl[1]
                        drawCircle(Brush.radialGradient(0f to Color(0x61B2E32A), .55f to Color(0x1AB2E32A), 1f to Color.Transparent, center = c, radius = r), r, c, alpha = fl[0])
                    }
                    scale(s, s, pivot = Offset.Zero) {
                        translate(10f, 30f) { drawIntroLogo(time, paths, qBody) }
                    }
                }
                // "clique!" em cima do "q" no momento do encontro
                val ck = keyframes(time, 1800, 1000, EASE, CLICK_FRAMES)
                Text(
                    t("clique!"),
                    Modifier
                        .align(Alignment.TopStart)
                        .offset(x = lockW * .81f - 28.dp, y = lockW * (188f / 344f) * .06f)
                        .graphicsLayer { translationY = with(density) { ck[0].dp.toPx() }; scaleX = ck[1]; scaleY = ck[1]; alpha = ck[2] },
                    color = Kliq.Lima,
                    fontFamily = Sora,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp,
                    letterSpacing = .04.em,
                )
            }
            if (product != null) {
                // nome do produto embaixo, alinhado ao início do lettering
                val p = seg(time, 2200, 900, KLIQ)
                Text(
                    product,
                    Modifier
                        .width(lockW)
                        .padding(start = lockW * .413f)
                        .offset(y = -(lockW * .02f))
                        .graphicsLayer { alpha = p; translationY = with(density) { 18.dp.toPx() } * (1 - p) },
                    color = Kliq.SalviaClara,
                    fontFamily = Sora,
                    fontWeight = FontWeight.Light,
                    fontSize = (lockW.value * .093f).coerceIn(26f, 50f).sp,
                    letterSpacing = lerp(.16f, .02f, p).em,
                    lineHeight = 50.sp,
                )
            }
            val tg = seg(time, 2550, 800, KLIQ)
            Text(
                tagline,
                Modifier.padding(top = 36.dp, start = 16.dp, end = 16.dp).graphicsLayer { alpha = tg; translationY = with(density) { 16.dp.toPx() } * (1 - tg) },
                color = Color.White.copy(alpha = .8f),
                fontFamily = Sora,
                fontWeight = FontWeight.Light,
                fontSize = 16.sp,
                textAlign = TextAlign.Center,
            )
        }
    }
}

/** O logo da abertura no viewBox do lettering, com cada peça no seu tempo */
private fun DrawScope.drawIntroLogo(time: Float, paths: List<Path>, qBody: Path) {
    // 4. impacto: o logo inteiro sente o encaixe
    val bump = keyframes(time, 1780, 550, BUMP, listOf(
        Frame(0f, floatArrayOf(1f, 0f)), Frame(.35f, floatArrayOf(.965f, -4f)), Frame(.70f, floatArrayOf(1.04f, 0f)), Frame(1f, floatArrayOf(1f, 0f)),
    ))
    withTransform({
        translate(bump[1], 0f)
        scale(bump[0], bump[0], pivot = Offset(157f, 64f))
    }) {
        // 1. peças do símbolo
        translate(0f, 5f) {
            scale(.92f, .92f, pivot = Offset.Zero) {
                val delays = listOf(150, 280, 410, 540)
                val from = listOf(Offset(-40f, 0f), Offset(0f, -40f), Offset(40f, 0f), Offset(0f, 40f))
                PIECES_DARK.forEachIndexed { i, p ->
                    val k = seg(time, delays[i], 800, SNAP)
                    if (time >= delays[i]) translate(from[i].x * (1 - k), from[i].y * (1 - k)) { drawPiece(p, alpha = (k.coerceIn(0f, 1f))) }
                }
                val core = seg(time, 780, 600, POP)
                if (time >= 780) scale(core, core, pivot = Offset(50f, 50f)) { drawCircle(Color.White, 12f, Offset(50f, 50f), alpha = core.coerceIn(0f, 1f)) }
            }
        }
        translate(120f, 0f) {
            val stroke = Stroke(14f, cap = StrokeCap.Round, join = StrokeJoin.Round)
            // 2. lettering "kli" desenhado (dasharray 140)
            val strokeDelays = listOf(700, 850, 850, 950, 1050)
            paths.forEachIndexed { i, path ->
                val p = seg(time, strokeDelays[i], 700, DRAW)
                if (p > 0f) {
                    val m = PathMeasure().apply { setPath(path, false) }
                    val len = (140f * p).coerceAtMost(m.length)
                    val out = Path()
                    m.getSegment(0f, len, out, true)
                    drawPath(out, Color.White, style = stroke)
                }
            }
            // 3. o "q" chega, recua e encaixa
            val q = keyframes(time, 450, 1700, QEASE, Q_FRAMES)
            if (q[4] > 0f) {
                val origin = Offset(146.9f, 71.25f)
                withTransform({
                    translate(q[0], q[1])
                    rotate(q[2], origin)
                    scale(q[3], q[3], origin)
                }) {
                    drawCircle(Color.White, 22f, Offset(150f, 67f), style = stroke, alpha = q[4])
                    drawPath(qBody, Color.White, style = stroke, alpha = q[4])
                }
            }
            // anel
            val ring = seg(time, 1780, 1000, RING)
            if (time >= 1780 && ring < 1f) {
                drawCircle(Kliq.Lima, 16f * lerp(.4f, 3.4f, ring), Offset(128f, 67f), alpha = .9f * (1 - ring), style = Stroke(lerp(6f, .5f, ring)))
            }
            // faíscas
            val sp = seg(time, 1780, 550, EASE_OUT)
            if (time >= 1780 && sp < 1f) {
                for (i in 0 until 8) {
                    rotate(i * 45f, Offset(128f, 67f)) {
                        val dy = -26f * sp
                        val len = 10f * lerp(.4f, 1f, sp)
                        drawLine(Kliq.Lima, Offset(128f, 40f + dy), Offset(128f, 40f + dy - len), 4f, StrokeCap.Round, alpha = 1 - sp)
                    }
                }
            }
            // pingo do "i"
            val d = keyframes(time, 1840, 600, DOT, listOf(Frame(0f, floatArrayOf(0f, 0f, -20f)), Frame(.6f, floatArrayOf(1f, 1.5f, 0f)), Frame(1f, floatArrayOf(1f, 1f, 0f))))
            if (d[0] > 0f) translate(0f, d[2]) { drawCircle(Kliq.Lima, 9f * d[1], Offset(106f, 24f), alpha = d[0].coerceIn(0f, 1f)) }
        }
    }
}
