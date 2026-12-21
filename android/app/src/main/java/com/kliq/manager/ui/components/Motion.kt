package com.kliq.manager.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

/**
 * Animações de entrada do Kliq (index.css do site): fade + subida curta, em sequência.
 * A página só anima depois que a cortina da abertura começa a subir ([LocalPageReady]).
 */
val LocalPageReady = compositionLocalOf { true }

/** cubic-bezier(.16,1,.3,1) — a curva de entrada usada em todo o site */
val EaseKliq = CubicBezierEasing(.16f, 1f, .3f, 1f)

enum class Enter { Up, Left, Right, Down }

/**
 * Entrada de um bloco.
 * - [index] em blocos da página: 0, 80, 160, 240 e 320 ms (como `.page-enter`)
 * - [stagger] em itens de lista/grade: 50 ms + 60 ms por item, até 410 ms (como `.stagger`)
 */
fun Modifier.enter(
    index: Int = 0,
    stagger: Boolean = false,
    kind: Enter = Enter.Up,
    baseDelayMs: Int = 0,
    durationMs: Int = if (stagger) 650 else 700,
): Modifier = composed {
    val ready = LocalPageReady.current
    val progress = remember { Animatable(0f) }
    val density = LocalDensity.current
    val distance: Dp = when (kind) {
        Enter.Up -> 18.dp
        Enter.Left -> 14.dp
        Enter.Right -> 24.dp
        Enter.Down -> 12.dp
    }
    LaunchedEffect(ready) {
        if (!ready) return@LaunchedEffect
        val step = if (stagger) 50 + 60 * index.coerceAtMost(6) else 80 * index.coerceAtMost(4)
        delay((baseDelayMs + step).toLong())
        progress.animateTo(1f, tween(durationMs, easing = EaseKliq))
    }
    val px = with(density) { distance.toPx() }
    graphicsLayer {
        val p = progress.value
        alpha = p
        val off = (1f - p) * px
        when (kind) {
            Enter.Up -> translationY = off
            Enter.Down -> translationY = -off
            Enter.Left -> translationX = -off
            Enter.Right -> translationX = off
        }
    }
}
