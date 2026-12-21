package com.kliq.manager.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.MutableTransitionState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.Lang
import com.kliq.manager.i18n.initials
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.theme.Inter
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch

/* ======================= Fundos ======================= */

/** Fundo claro do site da Kliq: névoa + brilhos lima + grade sutil (.bg-kliq) */
fun Modifier.kliqBackground(): Modifier = this
    .background(Kliq.Nevoa)
    .drawBehind {
        val w = size.width
        val h = size.height
        drawRect(Brush.radialGradient(listOf(Color(0x38B2E32A), Color.Transparent), center = Offset(0f, h * .28f), radius = 520.dp.toPx() * .7f))
        drawRect(Brush.radialGradient(listOf(Color(0x3387C53A), Color.Transparent), center = Offset(w, 0f), radius = 760.dp.toPx() * .6f))
        drawRect(Brush.radialGradient(listOf(Color(0x1FB2E32A), Color.Transparent), center = Offset(w * .9f, h * .85f), radius = 640.dp.toPx() * .6f))
        val step = 56.dp.toPx()
        val grid = Color(0x09031C04)
        var x = 0f
        while (x < w) { drawLine(grid, Offset(x, 0f), Offset(x, h), 1f); x += step }
        var y = 0f
        while (y < h) { drawLine(grid, Offset(0f, y), Offset(w, y), 1f); y += step }
    }

/* ======================= Cartões e textos ======================= */

private val CardShape = RoundedCornerShape(20.dp)

/** .card: branco, borda clara e sombra verde suave */
@Composable
fun KCard(
    modifier: Modifier = Modifier,
    padding: Dp = 20.dp,
    color: Color = Color.White,
    border: Color? = Kliq.Borda,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier
            .shadow(14.dp, CardShape, ambientColor = Color(0x33195609), spotColor = Color(0x4D195609))
            .clip(CardShape)
            .background(color)
            .then(if (border != null) Modifier.border(1.dp, border, CardShape) else Modifier)
            .padding(padding),
        content = content,
    )
}

/** Cartão escuro (bg-noite) dos resumos */
@Composable
fun DarkCard(modifier: Modifier = Modifier, padding: Dp = 24.dp, content: @Composable ColumnScope.() -> Unit) =
    KCard(modifier, padding, Kliq.Noite, null, content)

@Composable
fun Eyebrow(text: String, modifier: Modifier = Modifier) {
    Row(
        modifier
            .clip(CircleShape)
            .background(Color.White)
            .border(1.dp, Kliq.Borda, CircleShape)
            .padding(horizontal = 14.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(Modifier.size(7.dp).clip(CircleShape).background(Kliq.Folha))
        Text(text.uppercase(I18n.locale), fontFamily = Inter, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = .14.em, color = Kliq.Floresta)
    }
}

@Composable
fun Title(text: String, modifier: Modifier = Modifier, size: TextUnit = 30.sp, color: Color = Kliq.Noite) =
    Text(text, modifier, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = size, lineHeight = size * 1.2f, letterSpacing = (-0.025).em, color = color)

@Composable
fun SectionTitle(text: String, icon: ImageVector? = null, modifier: Modifier = Modifier, color: Color = Kliq.Noite) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        if (icon != null) Icon(icon, null, Modifier.size(18.dp), tint = Kliq.Floresta)
        Text(text, fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, color = color)
    }
}

@Composable
fun Muted(text: String, modifier: Modifier = Modifier, size: TextUnit = 14.sp, color: Color = Kliq.Ardosia, align: TextAlign? = null, maxLines: Int = Int.MAX_VALUE) =
    Text(text, modifier, fontFamily = Inter, fontSize = size, color = color, textAlign = align, maxLines = maxLines, overflow = TextOverflow.Ellipsis, lineHeight = size * 1.45f)

@Composable
fun Muted(text: AnnotatedString, modifier: Modifier = Modifier, size: TextUnit = 14.sp, color: Color = Kliq.Ardosia, align: TextAlign? = null) =
    Text(text, modifier, fontFamily = Inter, fontSize = size, color = color, textAlign = align, lineHeight = size * 1.45f)

/** Cabeçalho das telas: selo, título grande, descrição e ações */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PageHeader(eyebrow: String, title: String, description: String? = null, actions: (@Composable () -> Unit)? = null) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Eyebrow(eyebrow)
        Title(title)
        if (description != null) Muted(description, size = 16.sp)
        if (actions != null) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { actions() }
    }
}

enum class Tone { Error, Success, Warning }

@Composable
fun AlertBox(text: String, tone: Tone = Tone.Error, modifier: Modifier = Modifier) {
    val (bg, fg) = when (tone) {
        Tone.Error -> Kliq.Red50 to Kliq.Red800
        Tone.Success -> Kliq.Broto to Kliq.Floresta
        Tone.Warning -> Kliq.Amber50 to Kliq.Amber900
    }
    Text(text, modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(bg).padding(horizontal = 16.dp, vertical = 12.dp), color = fg, fontFamily = Inter, fontSize = 14.sp)
}

@Composable
fun Spinner(label: String? = null, color: Color = Kliq.Ardosia) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        CircularProgressIndicator(Modifier.size(16.dp), color = Kliq.Floresta, strokeWidth = 2.dp)
        Text(label ?: t("Carregando…"), color = color, fontSize = 14.sp, fontFamily = Inter)
    }
}

@Composable
fun SmallSpinner(color: Color, size: Dp = 16.dp) = CircularProgressIndicator(Modifier.size(size), color = color, strokeWidth = 2.dp)

@Composable
fun Avatar(name: String, size: Dp = 40.dp, dark: Boolean = false) {
    Box(
        Modifier.size(size).clip(CircleShape).background(if (dark) Kliq.Musgo else Kliq.Floresta),
        contentAlignment = Alignment.Center,
    ) {
        Text(initials(name), color = Kliq.Lima, fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = (size.value * .34f).sp)
    }
}

@Composable
fun EmptyState(title: String, content: (@Composable () -> Unit)? = null) {
    KCard(Modifier.fillMaxWidth(), padding = 24.dp) {
        Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, textAlign = TextAlign.Center)
            content?.invoke()
        }
    }
}

/** Aviso das telas que o profissional só pode ver */
@Composable
fun ReadOnlyNote() {
    Row(
        Modifier.clip(CircleShape).background(Kliq.Nevoa).padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(Icons.Outlined.Visibility, null, Modifier.size(16.dp), tint = Kliq.Floresta)
        Text(t("Somente visualização. Só o administrador da conta pode alterar."), fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
    }
}

@Composable
fun WarningBanner(text: AnnotatedString, modifier: Modifier = Modifier, icon: ImageVector = Icons.Filled.Warning) {
    Row(
        modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Kliq.Amber50).border(1.dp, Kliq.Amber200, RoundedCornerShape(16.dp)).padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(icon, null, Modifier.size(16.dp).padding(top = 2.dp), tint = Kliq.Amber900)
        Text(text, color = Kliq.Amber900, fontSize = 14.sp, fontFamily = Inter)
    }
}

/* ======================= Blocos de métricas ======================= */

enum class TileStyle(val bg: Color, val iconBg: Color, val iconTint: Color, val dark: Boolean = false) {
    Green(Kliq.TileGreen, Kliq.Floresta, Kliq.Lima),
    Lime(Kliq.TileLime, Kliq.Lima, Kliq.Noite),
    Slate(Kliq.TileSlate, Kliq.Ardosia, Color.White),
    Broto(Kliq.Broto, Kliq.FolhaSimbolo, Color.White),
    White(Color.White, Kliq.Nevoa, Kliq.Ardosia),
    Dark(Kliq.Noite, Kliq.Musgo, Kliq.Lima, dark = true),
}

/** .tile: bloco pastel com ícone, rótulo, valor grande e legenda */
@Composable
fun Tile(style: TileStyle, icon: ImageVector, label: String, value: String, caption: String, modifier: Modifier = Modifier, valueSuffix: String? = null, captionContent: (@Composable () -> Unit)? = null) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier
            .clip(shape)
            .background(style.bg)
            .then(if (style == TileStyle.White) Modifier.border(1.dp, Kliq.Borda, shape) else Modifier)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(style.iconBg), contentAlignment = Alignment.Center) {
            Icon(icon, null, Modifier.size(18.dp), tint = style.iconTint)
        }
        Text(label, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = if (style.dark) Kliq.SalviaClara else Kliq.Ardosia, maxLines = 2)
        Row(verticalAlignment = Alignment.Bottom) {
            Text(value, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 24.sp, lineHeight = 28.sp, color = if (style.dark) Kliq.Lima else Kliq.Noite, maxLines = 2)
            if (valueSuffix != null) Text(" $valueSuffix", fontSize = 15.sp, color = Kliq.Ardosia, modifier = Modifier.padding(bottom = 2.dp))
        }
        if (captionContent != null) captionContent()
        else Text(caption, fontSize = 12.sp, color = if (style.dark) Kliq.SalviaClara else Kliq.Ardosia, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

/** Grade de 2 colunas para os blocos (como `grid-cols-2` no celular), com entrada em sequência */
@Composable
fun TileGrid(count: Int, item: @Composable (index: Int, modifier: Modifier) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        for (row in 0 until (count + 1) / 2) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.height(androidx.compose.foundation.layout.IntrinsicSize.Max)) {
                for (col in 0..1) {
                    val i = row * 2 + col
                    if (i < count) item(i, Modifier.weight(1f).fillMaxHeight().enter(i, stagger = true))
                    else Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

/* ======================= Botões ======================= */

/**
 * .btn-primary: pílula verde-floresta com a "bolinha" lima da seta.
 * [onDark] = versão do painel escuro (login): pílula lima com bolinha noite.
 */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = Icons.AutoMirrored.Filled.ArrowForward,
    enabled: Boolean = true,
    busy: Boolean = false,
    onDark: Boolean = false,
    lime: Boolean = onDark,
    spread: Boolean = false,
) {
    val bg = if (lime) Kliq.Lima else Kliq.Floresta
    val fg = if (lime) Kliq.Noite else Color.White
    val dotBg = if (lime) Kliq.Noite else Kliq.Lima
    val dotFg = if (lime) Kliq.Lima else Kliq.Noite
    val shape = CircleShape
    Row(
        modifier
            .alpha(if (enabled) 1f else .5f)
            .shadow(if (enabled) 10.dp else 0.dp, shape, ambientColor = bg, spotColor = if (lime) Kliq.Lima else Color(0x99195609))
            .clip(shape)
            .background(bg)
            .clickable(enabled = enabled && !busy, onClick = onClick)
            .heightIn(min = 48.dp)
            .padding(start = if (icon == null) 24.dp else 20.dp, end = if (icon == null) 24.dp else 6.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = if (spread) Arrangement.SpaceBetween else Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally),
    ) {
        Text(text, color = fg, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, fontFamily = Inter)
        if (icon != null) {
            Box(Modifier.size(34.dp).clip(CircleShape).background(dotBg), contentAlignment = Alignment.Center) {
                if (busy) SmallSpinner(dotFg) else Icon(icon, null, Modifier.size(16.dp), tint = dotFg)
            }
        }
    }
}

/** .btn-secondary: pílula branca com borda */
@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    busy: Boolean = false,
    iconTint: Color = Kliq.Noite,
    minHeight: Dp = 44.dp,
) {
    Row(
        modifier
            .alpha(if (enabled) 1f else .5f)
            .clip(CircleShape)
            .background(Color.White)
            .border(1.dp, Kliq.BordaForte, CircleShape)
            .clickable(enabled = enabled && !busy, onClick = onClick)
            .heightIn(min = minHeight)
            .padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
    ) {
        if (busy) SmallSpinner(Kliq.Floresta) else if (icon != null) Icon(icon, null, Modifier.size(16.dp), tint = iconTint)
        Text(text, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = Kliq.Noite)
    }
}

/** .btn-icon: botão redondo com borda */
@Composable
fun IconCircle(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
    enabled: Boolean = true,
    danger: Boolean = false,
    tint: Color = Kliq.Ardosia,
    border: Color = Kliq.BordaForte,
    background: Color = Color.White,
) {
    Box(
        modifier
            .size(size)
            .alpha(if (enabled) 1f else .4f)
            .clip(CircleShape)
            .background(background)
            .border(1.dp, if (danger) Kliq.Red200 else border, CircleShape)
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription, Modifier.size(size * .38f), tint = if (danger) Kliq.Red700 else tint)
    }
}

/** Texto clicável verde (links do tipo "+ Adicionar") */
@Composable
fun LinkText(text: String, onClick: () -> Unit, color: Color = Kliq.Floresta, modifier: Modifier = Modifier) =
    Text(text, modifier.clip(RoundedCornerShape(8.dp)).clickable(onClick = onClick).padding(4.dp), color = color, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)

/* ======================= Campos ======================= */

/**
 * .field: campo com borda arredondada; ao focar, borda floresta e anel lima.
 * [dark] = painel noite do login/cadastro.
 */
@Composable
fun KField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    labelSuffix: String? = null,
    placeholder: String? = null,
    hint: String? = null,
    hintColor: Color? = null,
    keyboardType: KeyboardType = KeyboardType.Text,
    password: Boolean = false,
    dark: Boolean = false,
    enabled: Boolean = true,
    singleLine: Boolean = true,
    leading: ImageVector? = null,
    pill: Boolean = false,
    prefix: String? = null,
    textAlign: TextAlign = TextAlign.Start,
) {
    var show by remember { mutableStateOf(false) }
    val interaction = remember { MutableInteractionSource() }
    val focused by interaction.collectIsFocusedAsState()
    val shape = if (pill) CircleShape else RoundedCornerShape(12.dp)
    val borderColor = when {
        focused && dark -> Kliq.Lima
        focused -> Kliq.Floresta
        dark -> Kliq.BordaEscura
        else -> Kliq.BordaForte
    }
    val bg = when {
        dark -> Kliq.Noite2
        !enabled -> Kliq.Broto
        else -> Color.White
    }
    val textColor = when {
        dark -> Color.White
        !enabled -> Kliq.Ardosia
        else -> Kliq.Noite
    }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (label != null) {
            Row {
                Text(label, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = if (dark) Kliq.SalviaClara else Kliq.Ardosia)
                if (labelSuffix != null) Text(" $labelSuffix", fontSize = 12.sp, color = Kliq.Salvia, modifier = Modifier.align(Alignment.CenterVertically))
            }
        }
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = singleLine,
            interactionSource = interaction,
            textStyle = TextStyle(fontFamily = Inter, fontSize = 16.sp, color = textColor, textAlign = textAlign),
            cursorBrush = SolidColor(if (dark) Kliq.Lima else Kliq.Floresta),
            keyboardOptions = KeyboardOptions(keyboardType = if (password) KeyboardType.Password else keyboardType),
            visualTransformation = if (password && !show) PasswordVisualTransformation() else VisualTransformation.None,
            modifier = Modifier
                .fillMaxWidth()
                .then(if (focused) Modifier.border(4.dp, (if (dark) Kliq.Lima.copy(alpha = .25f) else Kliq.Lima.copy(alpha = .4f)), shape) else Modifier)
                .padding(if (focused) 2.dp else 0.dp),
            decorationBox = { inner ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = if (focused) 44.dp else 48.dp)
                        .clip(shape)
                        .background(bg)
                        .border(1.dp, borderColor, shape)
                        .padding(start = if (prefix != null) 0.dp else if (leading != null) 12.dp else 16.dp, end = if (password) 4.dp else 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (prefix != null) {
                        Text(prefix, Modifier.background(Kliq.Broto).padding(horizontal = 12.dp, vertical = 14.dp), fontSize = 14.sp, color = Kliq.Ardosia, maxLines = 1)
                        Spacer(Modifier.width(12.dp))
                    }
                    if (leading != null) {
                        Icon(leading, null, Modifier.size(16.dp), tint = Kliq.Salvia)
                        Spacer(Modifier.width(10.dp))
                    }
                    Box(Modifier.weight(1f).padding(vertical = 12.dp)) {
                        if (value.isEmpty() && placeholder != null) Text(placeholder, color = Kliq.Salvia, fontSize = 16.sp, fontFamily = Inter, modifier = Modifier.fillMaxWidth(), textAlign = textAlign)
                        inner()
                    }
                    if (password) {
                        Box(
                            Modifier.size(40.dp).clip(RoundedCornerShape(8.dp)).clickable { show = !show },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                if (show) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                if (show) t("Ocultar senha") else t("Mostrar senha"),
                                Modifier.size(19.dp),
                                tint = Kliq.SalviaClara,
                            )
                        }
                    }
                }
            },
        )
        if (hint != null) Text(hint, fontSize = 12.sp, color = hintColor ?: Kliq.Salvia)
    }
}

/** Lista de opções (equivale ao <select> do site) */
@Composable
fun <T> SelectField(
    options: List<T>,
    selected: T?,
    onSelect: (T) -> Unit,
    display: (T) -> String,
    modifier: Modifier = Modifier,
    label: String? = null,
    placeholder: String = "",
    enabled: Boolean = true,
    pill: Boolean = false,
    minHeight: Dp = 48.dp,
) {
    var open by remember { mutableStateOf(false) }
    val shape = if (pill) CircleShape else RoundedCornerShape(12.dp)
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (label != null) Text(label, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
        Box {
            Row(
                Modifier
                    .fillMaxWidth()
                    .heightIn(min = minHeight)
                    .clip(shape)
                    .background(if (enabled) Color.White else Kliq.Broto)
                    .border(1.dp, if (open) Kliq.Floresta else Kliq.BordaForte, shape)
                    .clickable(enabled = enabled) { open = true }
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    selected?.let(display) ?: placeholder,
                    Modifier.weight(1f),
                    fontSize = if (pill) 14.sp else 16.sp,
                    color = if (selected == null) Kliq.Salvia else if (enabled) Kliq.Noite else Kliq.Ardosia,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Icon(Icons.Filled.ExpandMore, null, Modifier.size(18.dp), tint = Kliq.Ardosia)
            }
            DropdownMenu(open, onDismissRequest = { open = false }, modifier = Modifier.background(Color.White)) {
                options.forEach { o ->
                    DropdownMenuItem(
                        text = { Text(display(o), fontWeight = if (o == selected) FontWeight.SemiBold else FontWeight.Normal, color = if (o == selected) Kliq.Floresta else Kliq.Noite) },
                        onClick = { open = false; onSelect(o) },
                    )
                }
            }
        }
    }
}

/** Horários de 30 em 30 minutos (os campos de hora do site usam step=1800) */
val HALF_HOURS: List<String> = (0 until 48).map { "%02d:%02d".format(it / 2, (it % 2) * 30) }

@Composable
fun TimeSelect(value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier, label: String? = null, enabled: Boolean = true) {
    val options = if (value in HALF_HOURS) HALF_HOURS else (HALF_HOURS + value).sorted()
    SelectField(options, value, onChange, { it }, modifier, label, enabled = enabled, minHeight = 44.dp)
}

/** Caixa de seleção no verde da marca (accent-floresta) */
@Composable
fun KCheckbox(checked: Boolean, onChange: (Boolean) -> Unit, label: String? = null, enabled: Boolean = true, modifier: Modifier = Modifier, bold: Boolean = false) {
    Row(
        modifier.clip(RoundedCornerShape(8.dp)).clickable(enabled = enabled) { onChange(!checked) }.padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            Modifier.size(20.dp).clip(RoundedCornerShape(5.dp))
                .background(if (checked) Kliq.Floresta else Color.White)
                .border(1.5.dp, if (checked) Kliq.Floresta else Kliq.Salvia, RoundedCornerShape(5.dp)),
            contentAlignment = Alignment.Center,
        ) {
            if (checked) Icon(Icons.Filled.Check, null, Modifier.size(14.dp), tint = Color.White)
        }
        if (label != null) Text(label, fontSize = 14.sp, fontWeight = if (bold) FontWeight.SemiBold else FontWeight.Medium)
    }
}

/** Interruptor aberto/fechado (Funcionamento) */
@Composable
fun KSwitch(checked: Boolean, onChange: (Boolean) -> Unit, enabled: Boolean = true) {
    val offset by androidx.compose.animation.core.animateDpAsState(if (checked) 24.dp else 0.dp, label = "switch")
    val bg by androidx.compose.animation.animateColorAsState(if (checked) Kliq.Floresta else Kliq.BordaForte, label = "switchBg")
    Box(
        Modifier.size(48.dp, 28.dp).clip(CircleShape).background(bg).clickable(enabled = enabled) { onChange(!checked) }.padding(4.dp),
    ) {
        Box(Modifier.padding(start = offset).size(20.dp).shadow(2.dp, CircleShape).clip(CircleShape).background(Color.White))
    }
}

/** Grupo de pílulas (filtros de período, mensal/anual…) */
@Composable
fun Segmented(
    items: List<String>,
    selected: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
    fill: Boolean = false,
    activeBg: Color = Kliq.Floresta,
    activeFg: Color = Color.White,
    containerBg: Color = Color.White,
    border: Boolean = true,
    fontSize: TextUnit = 13.sp,
    height: Dp = 38.dp,
) {
    Row(
        modifier
            .clip(CircleShape)
            .background(containerBg)
            .then(if (border) Modifier.border(1.dp, Kliq.Borda, CircleShape) else Modifier)
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        items.forEachIndexed { i, label ->
            val on = i == selected
            val bg by androidx.compose.animation.animateColorAsState(if (on) activeBg else Color.Transparent, label = "seg")
            Box(
                Modifier
                    // Preenchendo a largura, cada opção ganha espaço conforme o texto: "Esta semana" não espreme
                    .then(if (fill) Modifier.weight(maxOf(label.length, 4).toFloat()) else Modifier)
                    .heightIn(min = height)
                    .clip(CircleShape)
                    .background(bg)
                    .clickable { onSelect(i) }
                    .padding(horizontal = if (fill) 4.dp else 16.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(label, fontSize = fontSize, fontWeight = FontWeight.SemiBold, color = if (on) activeFg else Kliq.Ardosia, maxLines = 1, softWrap = false)
            }
        }
    }
}

/** Chip de serviço (.chip-on / .chip-off) */
@Composable
fun ToggleChip(text: String, on: Boolean, onClick: () -> Unit, sub: String? = null, enabled: Boolean = true) {
    val shape = if (sub != null) RoundedCornerShape(16.dp) else CircleShape
    Column(
        Modifier
            .heightIn(min = 40.dp)
            .clip(shape)
            .background(if (on) Color(0xFFF1F8E2) else Color.White)
            .border(1.5.dp, if (on) Kliq.Floresta else Kliq.Borda, shape)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text(text, fontSize = 14.sp, fontWeight = if (sub != null) FontWeight.SemiBold else FontWeight.Medium, color = if (on) Kliq.Floresta else Kliq.Noite)
        if (sub != null) Text(sub, fontSize = 12.sp, color = (if (on) Kliq.Floresta else Kliq.Noite).copy(alpha = .8f))
    }
}

/* ======================= Idioma ======================= */

/** PT · EN · ES — um toque para mudar; a escolha fica salva no aparelho */
@Composable
fun LanguageSwitcher(dark: Boolean = true, modifier: Modifier = Modifier) {
    Row(
        modifier
            .clip(CircleShape)
            .then(if (dark) Modifier else Modifier.background(Color.White))
            .border(1.dp, if (dark) Kliq.BordaEscura else Kliq.Borda, CircleShape)
            .padding(4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Icon(Icons.Filled.Language, t("Idioma"), Modifier.padding(horizontal = 6.dp).size(15.dp), tint = if (dark) Kliq.SalviaClara else Kliq.Floresta)
        Lang.entries.forEach { l ->
            val on = l == I18n.lang
            Box(
                Modifier
                    .defaultMinSize(minWidth = 38.dp, minHeight = 32.dp)
                    .clip(CircleShape)
                    .background(if (on) (if (dark) Kliq.Lima else Kliq.Floresta) else Color.Transparent)
                    .clickable { I18n.set(l) }
                    .padding(horizontal = 8.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    l.short,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = .04.em,
                    color = if (on) (if (dark) Kliq.Noite else Color.White) else if (dark) Kliq.SalviaClara else Kliq.Ardosia,
                )
            }
        }
    }
}

/* ======================= Janelas ======================= */

/**
 * Janela por cima da tela. No celular ocupa a tela inteira e entra de baixo para cima,
 * como uma página nova (o Modal do site). As ações do rodapé ficam presas embaixo.
 */
@Composable
fun KModal(
    open: Boolean,
    title: String,
    onClose: () -> Unit,
    footer: (@Composable ColumnScope.() -> Unit)? = null,
    scroll: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    if (!open) return
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        val state = remember { MutableTransitionState(false).apply { targetState = true } }
        AnimatedVisibility(
            state,
            enter = slideInVertically(tween(280, easing = androidx.compose.animation.core.CubicBezierEasing(.2f, .8f, .2f, 1f))) { it / 20 } + fadeIn(tween(280)),
        ) {
            Column(Modifier.fillMaxSize().background(Color.White).imePadding()) {
                Row(
                    Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(start = 20.dp, end = 20.dp, top = 14.dp, bottom = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(title, Modifier.weight(1f), fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 20.sp)
                    IconCircle(Icons.Filled.Close, t("Fechar"), onClose, size = 40.dp)
                }
                Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                Column(
                    Modifier.weight(1f).fillMaxWidth().then(if (scroll) Modifier.verticalScroll(rememberScrollState()) else Modifier).padding(20.dp),
                    content = content,
                )
                if (footer != null) {
                    Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                    Column(
                        Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.navigationBars).padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        content = footer,
                    )
                } else {
                    Spacer(Modifier.windowInsetsPadding(WindowInsets.navigationBars))
                }
            }
        }
    }
}

/** Confirmação personalizada (useConfirm do site): `if (confirm.ask(...)) { … }` */
class ConfirmState {
    data class Request(val title: String, val message: AnnotatedString, val confirmLabel: String, val danger: Boolean, val result: CompletableDeferred<Boolean>)

    var current by mutableStateOf<Request?>(null)
        private set

    suspend fun ask(title: String, message: AnnotatedString, confirmLabel: String, danger: Boolean = true): Boolean {
        val req = Request(title, message, confirmLabel, danger, CompletableDeferred())
        current = req
        return req.result.await().also { current = null }
    }

    fun answer(ok: Boolean) {
        current?.result?.complete(ok)
        current = null
    }
}

@Composable
fun rememberConfirm() = remember { ConfirmState() }

@Composable
fun ConfirmHost(state: ConfirmState) {
    val req = state.current ?: return
    KModal(
        open = true,
        title = req.title,
        onClose = { state.answer(false) },
        footer = {
            Row(
                Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(CircleShape)
                    .background(if (req.danger) Kliq.Red700 else Kliq.Floresta)
                    .clickable { state.answer(true) },
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(req.confirmLabel, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            }
            SecondaryButton(t("Voltar"), { state.answer(false) }, Modifier.fillMaxWidth(), minHeight = 48.dp)
        },
    ) {
        Column(
            Modifier.fillMaxWidth().padding(vertical = 48.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Box(
                Modifier.size(56.dp).clip(RoundedCornerShape(16.dp)).background(if (req.danger) Kliq.Red50 else Kliq.Broto),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Filled.Warning, null, Modifier.size(26.dp), tint = if (req.danger) Kliq.Red700 else Kliq.Floresta)
            }
            Muted(req.message, size = 15.sp, align = TextAlign.Center)
        }
    }
}

/** Atalho para disparar uma confirmação a partir de um clique */
@Composable
fun rememberLauncher(): (suspend () -> Unit) -> Unit {
    val scope = rememberCoroutineScope()
    return { block -> scope.launch { block() } }
}

/** Espaçamento padrão entre blocos de uma tela (gap-7 do site) */
val PageGap = 28.dp
val ScreenPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 32.dp, bottom = 64.dp)

@Composable
fun Divider(color: Color = Kliq.Borda) = Box(Modifier.fillMaxWidth().height(1.dp).background(color))

@Composable
fun Dot(color: Color, size: Dp = 10.dp, shape: androidx.compose.ui.graphics.Shape = RoundedCornerShape(3.dp)) = Box(Modifier.size(size).clip(shape).background(color))

/** Pílula de status (preço, "Cancelado", "Sem acesso"…) */
@Composable
fun Pill(text: String, bg: Color, fg: Color, icon: ImageVector? = null, modifier: Modifier = Modifier) {
    Row(
        modifier.clip(CircleShape).background(bg).padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (icon != null) Icon(icon, null, Modifier.size(13.dp), tint = fg)
        Text(text, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = fg, maxLines = 1)
    }
}
