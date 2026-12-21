package com.kliq.manager.ui.auth

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.InfiniteRepeatableSpec
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.EventAvailable
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.animation.core.Animatable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Session
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.brand.KliqLogo
import com.kliq.manager.ui.brand.PIECES_LIGHT
import com.kliq.manager.ui.brand.drawPiece
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.EaseKliq
import com.kliq.manager.ui.components.Enter
import com.kliq.manager.ui.components.KField
import com.kliq.manager.ui.components.LanguageSwitcher
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.components.kliqBackground
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.launch

/**
 * Layout de login/cadastro (AuthShell do site, versão celular):
 * em cima a ilustração clara da marca; embaixo o painel noite com o formulário, que sobe por cima.
 */
@Composable
fun AuthShell(title: String, subtitle: String, footer: @Composable () -> Unit, content: @Composable () -> Unit) {
    // .animate-fade-up do cartão inteiro
    val enterP = remember { Animatable(0f) }
    LaunchedEffect(Unit) { enterP.animateTo(1f, tween(600, easing = EaseKliq)) }
    val density = LocalDensity.current

    Column(
        Modifier
            .fillMaxSize()
            .background(Kliq.Musgo)
            .verticalScroll(rememberScrollState())
            .imePadding()
            .graphicsLayer { alpha = enterP.value; translationY = with(density) { 16.dp.toPx() } * (1 - enterP.value) },
    ) {
        // Lado claro com ilustração
        Column(
            Modifier.fillMaxWidth().kliqBackground().windowInsetsPadding(WindowInsets.statusBars).padding(start = 24.dp, end = 24.dp, top = 24.dp, bottom = 48.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp),
        ) {
            KliqLogo(Modifier.enter(kind = Enter.Down, durationMs = 600), height = 36.dp, onDark = false)
            Illustration()
        }
        // Lado escuro com o formulário
        Column(
            Modifier
                .fillMaxWidth()
                .offset(y = (-28).dp)
                .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp))
                .background(Kliq.Musgo)
                .windowInsetsPadding(WindowInsets.navigationBars)
                .padding(start = 24.dp, end = 24.dp, top = 36.dp, bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(28.dp),
        ) {
            LanguageSwitcher(dark = true, modifier = Modifier.align(Alignment.End).enter(kind = Enter.Right, baseDelayMs = 250, durationMs = 800))
            Column(Modifier.enter(kind = Enter.Right, baseDelayMs = 250, durationMs = 800), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(title, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 32.sp, letterSpacing = (-0.025).em, color = Color.White, lineHeight = 38.sp)
                Text(subtitle, color = Kliq.SalviaClara, fontSize = 16.sp)
            }
            Box(Modifier.enter(kind = Enter.Right, baseDelayMs = 250, durationMs = 800)) { content() }
            footer()
        }
    }
}

/** Peças do símbolo se encaixando, bolhas e cartões flutuantes */
@Composable
private fun Illustration() {
    val snap = remember { List(4) { Animatable(0f) } }
    val pop = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        snap.forEachIndexed { i, a -> launch { kotlinx.coroutines.delay(200L + i * 120L); a.animateTo(1f, tween(900, easing = androidx.compose.animation.core.CubicBezierEasing(.34f, 1.56f, .64f, 1f))) } }
        launch { kotlinx.coroutines.delay(800); pop.animateTo(1f, tween(600, easing = androidx.compose.animation.core.CubicBezierEasing(.3f, 1.7f, .5f, 1f))) }
    }
    val float = rememberInfiniteTransition(label = "float")
    val y1 by float.animateFloat(0f, -10f, InfiniteRepeatableSpec(tween(3000, easing = androidx.compose.animation.core.FastOutSlowInEasing), RepeatMode.Reverse), label = "y1")
    val y2 by float.animateFloat(0f, -10f, InfiniteRepeatableSpec(tween(4000, easing = androidx.compose.animation.core.FastOutSlowInEasing), RepeatMode.Reverse), label = "y2")
    val density = LocalDensity.current

    Box(Modifier.fillMaxWidth().height(240.dp), contentAlignment = Alignment.Center) {
        Box(Modifier.size(190.dp).clip(CircleShape).background(Color(0xFFE6F2D3)))
        Box(Modifier.size(130.dp).clip(CircleShape).background(Color.White.copy(alpha = .7f)))
        Box(Modifier.align(Alignment.TopStart).offset(20.dp, 18.dp).size(40.dp).shadow(8.dp, CircleShape).clip(CircleShape).background(Color.White))
        Box(Modifier.align(Alignment.BottomEnd).offset((-34).dp, (-14).dp).size(24.dp).clip(CircleShape).background(Kliq.Lima.copy(alpha = .6f)))
        Box(Modifier.align(Alignment.TopEnd).offset((-14).dp, 52.dp).size(16.dp).clip(CircleShape).background(Kliq.Folha.copy(alpha = .5f)))

        Canvas(Modifier.size(100.dp)) {
            val s = size.width / 100f
            val from = listOf(Offset(-46f, 0f), Offset(0f, -46f), Offset(46f, 0f), Offset(0f, 46f))
            scale(s, s, pivot = Offset.Zero) {
                PIECES_LIGHT.forEachIndexed { i, p ->
                    val k = snap[i].value
                    translate(from[i].x * (1 - k), from[i].y * (1 - k)) { drawPiece(p, alpha = k.coerceIn(0f, 1f)) }
                }
                scale(pop.value, pop.value, pivot = Offset(50f, 50f)) { drawCircle(Kliq.Noite, 12f, Offset(50f, 50f), alpha = pop.value.coerceIn(0f, 1f)) }
            }
        }

        // Cartões flutuantes
        Row(
            Modifier.align(Alignment.TopStart).offset(y = 24.dp).graphicsLayer { translationY = with(density) { y1.dp.toPx() } }
                .shadow(12.dp, RoundedCornerShape(16.dp), spotColor = Color(0x47195609)).clip(RoundedCornerShape(16.dp)).background(Color.White)
                .border(1.dp, Kliq.Borda, RoundedCornerShape(16.dp)).padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            Box(Modifier.size(30.dp).clip(RoundedCornerShape(8.dp)).background(Kliq.Noite), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.EventAvailable, null, Modifier.size(15.dp), tint = Kliq.Lima)
            }
            Column {
                Text(t("Horário reservado"), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Text("${t("Corte + barba")} · 14:00", fontSize = 11.sp, color = Kliq.Ardosia)
            }
        }
        Row(
            Modifier.align(Alignment.BottomStart).offset(y = (-4).dp).graphicsLayer { translationY = with(density) { y2.dp.toPx() } }
                .shadow(12.dp, CircleShape, spotColor = Color(0x47195609)).clip(CircleShape).background(Color.White)
                .border(1.dp, Kliq.Borda, CircleShape).padding(start = 6.dp, end = 14.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(Modifier.size(26.dp).clip(CircleShape).background(Kliq.Lima), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.Check, null, Modifier.size(14.dp), tint = Kliq.Noite)
            }
            Text(t("Clique! Tudo encaixado"), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        Column(
            Modifier.align(Alignment.CenterEnd).offset(y = 30.dp).graphicsLayer { translationY = with(density) { y1.dp.toPx() } }
                .shadow(12.dp, RoundedCornerShape(16.dp), spotColor = Color(0x47195609)).clip(RoundedCornerShape(16.dp)).background(Color.White)
                .border(1.dp, Kliq.Borda, RoundedCornerShape(16.dp)).padding(horizontal = 12.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                Icon(Icons.AutoMirrored.Filled.TrendingUp, null, Modifier.size(13.dp), tint = Kliq.Floresta)
                Text(t("Resultados"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Floresta)
            }
            Row(Modifier.height(26.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf(.40f, .55f, .48f, .70f, .85f).forEachIndexed { i, h ->
                    Box(Modifier.width(8.dp).height(26.dp * h).clip(RoundedCornerShape(topStart = 3.dp, topEnd = 3.dp)).background(Kliq.Floresta.copy(alpha = .45f + i * .13f)))
                }
            }
        }
    }
}

@Composable
private fun FooterLink(prefix: String, link: String, onClick: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("$prefix ", color = Kliq.SalviaClara, fontSize = 14.sp)
        Text(link, Modifier.clip(RoundedCornerShape(6.dp)).clickable(onClick = onClick).padding(2.dp), color = Kliq.Lima, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }
}

@Composable
fun LoginScreen(onRegister: () -> Unit) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        if (busy) return
        busy = true
        error = ""
        scope.launch {
            try {
                Session.login(email, password)
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível entrar."))
            } finally {
                busy = false
            }
        }
    }

    AuthShell(
        title = t("Entrar"),
        subtitle = t("Acesse a agenda do seu estabelecimento."),
        footer = { FooterLink(t("Ainda não tem conta?"), t("Criar conta grátis"), onRegister) },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            KField(email, { email = it }, label = t("E-mail"), keyboardType = KeyboardType.Email, dark = true)
            KField(password, { password = it }, label = t("Senha"), password = true, dark = true)
            if (error.isNotEmpty()) AlertBox(error)
            PrimaryButton(
                if (busy) t("Entrando…") else t("Entrar"),
                ::submit,
                Modifier.fillMaxWidth().padding(top = 8.dp),
                busy = busy,
                enabled = email.isNotBlank() && password.isNotEmpty(),
                onDark = true,
                spread = true,
            )
        }
    }
}

@Composable
fun RegisterScreen(onLogin: () -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var confirm by rememberSaveable { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    BackHandler(onBack = onLogin)

    // Só avisa depois que a pessoa começou a digitar a confirmação
    val mismatch = confirm.isNotEmpty() && confirm != password

    fun submit() {
        if (busy) return
        if (password != confirm) {
            error = t("As senhas não conferem. Digite a mesma senha nos dois campos.")
            return
        }
        busy = true
        error = ""
        scope.launch {
            try {
                Session.register(name, email, password)
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível criar a conta."))
            } finally {
                busy = false
            }
        }
    }

    AuthShell(
        title = t("Criar conta"),
        subtitle = t("Cadastre o seu estabelecimento e comece a receber agendamentos."),
        footer = { FooterLink(t("Já tem conta?"), t("Entrar"), onLogin) },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            KField(name, { if (it.length <= 80) name = it }, label = t("Nome do estabelecimento"), placeholder = t("Ex.: Studio Bella"), dark = true)
            KField(email, { email = it }, label = t("E-mail"), keyboardType = KeyboardType.Email, dark = true)
            KField(password, { password = it }, label = t("Senha"), password = true, dark = true, hint = t("Pelo menos 8 caracteres."))
            KField(
                confirm, { confirm = it }, label = t("Confirmar senha"), password = true, dark = true,
                hint = when {
                    mismatch -> t("As senhas não conferem.")
                    confirm.isNotEmpty() && confirm == password -> t("As senhas conferem.")
                    else -> t("Digite a mesma senha de novo.")
                },
                hintColor = if (mismatch) Kliq.Red300 else null,
            )
            if (error.isNotEmpty()) AlertBox(error)
            PrimaryButton(
                if (busy) t("Criando conta…") else t("Criar conta"),
                ::submit,
                Modifier.fillMaxWidth().padding(top = 8.dp),
                busy = busy,
                enabled = name.trim().length >= 2 && email.isNotBlank() && password.length >= 8 && confirm.isNotEmpty(),
                onDark = true,
                spread = true,
            )
        }
    }
}
