package com.kliq.manager.ui.theme

import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.kliq.manager.R

/** Cores do Kliq Design System (Manual de marca v1.0) — iguais ao tailwind.config.js do site */
object Kliq {
    val Noite = Color(0xFF031C04)
    val Noite2 = Color(0xFF0A2A0C)
    val Musgo = Color(0xFF1D302C)
    val Ardosia = Color(0xFF435559)
    val Salvia = Color(0xFF6B8383)
    val SalviaClara = Color(0xFF8FA5A5)
    val Floresta = Color(0xFF195609)
    val Folha = Color(0xFF87C53A)
    val FolhaSimbolo = Color(0xFF4E9A3A)
    val Lima = Color(0xFFB2E32A)
    val Nevoa = Color(0xFFF6F8F4)
    val Broto = Color(0xFFF1F6EC)
    val BrotoBorda = Color(0xFFDCE9CF)
    val Borda = Color(0xFFE3EAE0)
    val BordaForte = Color(0xFFDCE3DD)
    val BordaEscura = Color(0xFF1F3A22)

    // Tons pastel dos blocos de métricas
    val TileGreen = Color(0xFFE6F2D3)
    val TileLime = Color(0xFFF3F9DC)
    val TileSlate = Color(0xFFE4EBEA)

    // Estados
    val Red50 = Color(0xFFFEF2F2)
    val Red200 = Color(0xFFFECACA)
    val Red300 = Color(0xFFFCA5A5)
    val Red700 = Color(0xFFB91C1C)
    val Red800 = Color(0xFF991B1B)
    val Amber50 = Color(0xFFFFFBEB)
    val Amber100 = Color(0xFFFEF3C7)
    val Amber200 = Color(0xFFFDE68A)
    val Amber800 = Color(0xFF92400E)
    val Amber900 = Color(0xFF78350F)

    // Séries dos gráficos (paleta validada no site)
    val SeriesServices = Color(0xFF2E7D1A)
    val SeriesProducts = Color(0xFF87C53A)
}

@OptIn(ExperimentalTextApi::class)
private fun sora(weight: Int) = Font(R.font.sora, FontWeight(weight), variationSettings = FontVariation.Settings(FontVariation.weight(weight)))
@OptIn(ExperimentalTextApi::class)
private fun inter(weight: Int) = Font(R.font.inter, FontWeight(weight), variationSettings = FontVariation.Settings(FontVariation.weight(weight)))

/** Títulos e números (font-display) */
val Sora = FontFamily(sora(300), sora(400), sora(500), sora(600), sora(700))
/** Texto corrido (font-sans) */
val Inter = FontFamily(inter(400), inter(500), inter(600), inter(700))

val KliqTypography = Typography(
    bodyLarge = TextStyle(fontFamily = Inter, fontSize = 16.sp, lineHeight = 24.sp, color = Kliq.Noite),
    bodyMedium = TextStyle(fontFamily = Inter, fontSize = 14.sp, lineHeight = 20.sp, color = Kliq.Noite),
    bodySmall = TextStyle(fontFamily = Inter, fontSize = 12.sp, lineHeight = 16.sp, color = Kliq.Ardosia),
    labelLarge = TextStyle(fontFamily = Inter, fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
    titleLarge = TextStyle(fontFamily = Sora, fontSize = 20.sp, fontWeight = FontWeight.SemiBold),
    headlineLarge = TextStyle(fontFamily = Sora, fontSize = 30.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.025).em, lineHeight = 36.sp),
)

@Composable
fun KliqTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Kliq.Floresta,
            onPrimary = Color.White,
            secondary = Kliq.Lima,
            onSecondary = Kliq.Noite,
            background = Kliq.Nevoa,
            onBackground = Kliq.Noite,
            surface = Color.White,
            onSurface = Kliq.Noite,
            surfaceVariant = Kliq.Broto,
            onSurfaceVariant = Kliq.Ardosia,
            outline = Kliq.BordaForte,
            error = Kliq.Red700,
        ),
        typography = KliqTypography,
    ) {
        CompositionLocalProvider(
            androidx.compose.foundation.text.selection.LocalTextSelectionColors provides TextSelectionColors(Kliq.Floresta, Kliq.Lima.copy(alpha = .5f)),
            content = content,
        )
    }
}
