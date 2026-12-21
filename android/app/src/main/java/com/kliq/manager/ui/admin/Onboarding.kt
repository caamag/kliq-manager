package com.kliq.manager.ui.admin

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.components.EaseKliq
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora

private data class Slide(val icon: ImageVector, val title: String, val text: String)

private val ADMIN_SLIDES = listOf(
    Slide(Icons.Filled.AutoAwesome, "Boas-vindas ao Kliq", "Agenda, equipe, clientes e resultados do seu estabelecimento num lugar só."),
    Slide(Icons.Filled.CalendarMonth, "Sua agenda sempre à mão", "Veja os atendimentos de hoje, da semana e do mês, marque horários e cancele quando precisar."),
    Slide(Icons.Filled.Groups, "Equipe, serviços e horários", "Cadastre serviços, profissionais e escalas, e defina quando o estabelecimento abre."),
    Slide(Icons.Filled.QrCode2, "Clientes agendam sozinhos", "Em Estabelecimento fica o seu link e o QR code. O cliente escolhe serviço, profissional e horário, a qualquer hora."),
    Slide(Icons.Filled.BarChart, "Acompanhe e cresça", "Venda produtos e veja o faturamento em Resultados."),
)

private val PRO_SLIDES = listOf(
    Slide(Icons.Filled.AutoAwesome, "Boas-vindas ao Kliq", "Aqui você acompanha os seus atendimentos no estabelecimento."),
    Slide(Icons.Filled.CalendarMonth, "Minha agenda", "Seus horários de hoje, da semana e de todo o período, inclusive os cancelados."),
    Slide(Icons.Filled.Schedule, "Funcionamento e link", "Consulte os horários do estabelecimento e envie o link de agendamento para os seus clientes."),
    Slide(Icons.Filled.Person, "Meu perfil", "Atualize seus dados, os serviços que você executa e a sua senha."),
)

/** Tutorial de primeiro acesso: a apresentação em slides do celular (no máximo cinco) */
@Composable
fun Onboarding(role: String, onClose: () -> Unit) {
    val slides = if (role == "admin") ADMIN_SLIDES else PRO_SLIDES
    var i by remember { mutableIntStateOf(0) }
    val last = i == slides.size - 1
    BackHandler { if (i > 0) i-- else onClose() }

    Column(Modifier.fillMaxSize().background(Kliq.Noite).clickable(enabled = false) {}.windowInsetsPadding(WindowInsets.statusBars).windowInsetsPadding(WindowInsets.navigationBars)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Text(t("{n} de {total}", "n" to i + 1, "total" to slides.size), color = Kliq.SalviaClara, fontSize = 14.sp)
            Row(
                Modifier.heightIn(min = 44.dp).clip(CircleShape).clickable(onClick = onClose).padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Text(t("Pular"), color = Kliq.SalviaClara, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Icon(Icons.Filled.Close, null, Modifier.size(16.dp), tint = Kliq.SalviaClara)
            }
        }

        AnimatedContent(
            i,
            Modifier.weight(1f).fillMaxWidth(),
            transitionSpec = { (fadeIn(tween(600, easing = EaseKliq)) + slideInVertically(tween(600, easing = EaseKliq)) { it / 40 }) togetherWith fadeOut(tween(150)) },
            label = "slide",
        ) { n ->
            val slide = slides[n]
            Column(Modifier.fillMaxSize().padding(horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(32.dp, Alignment.CenterVertically)) {
                Box(Modifier.size(176.dp), contentAlignment = Alignment.Center) {
                    Box(Modifier.size(176.dp).clip(CircleShape).background(Kliq.Floresta.copy(alpha = .5f)))
                    Box(Modifier.size(128.dp).clip(CircleShape).background(Kliq.Musgo))
                    Box(Modifier.align(Alignment.TopEnd).offset((-8).dp, 16.dp).size(20.dp).clip(CircleShape).background(Kliq.Lima.copy(alpha = .7f)))
                    Box(Modifier.align(Alignment.BottomStart).offset(4.dp, (-24).dp).size(12.dp).clip(CircleShape).background(Color.White.copy(alpha = .3f)))
                    Icon(slide.icon, null, Modifier.size(56.dp), tint = Kliq.Lima)
                }
                Column(Modifier.widthIn(max = 380.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(t(slide.title), color = Color.White, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 28.sp, letterSpacing = (-0.02).em, lineHeight = 33.sp, textAlign = TextAlign.Center)
                    Text(t(slide.text), color = Kliq.SalviaClara, fontSize = 16.sp, textAlign = TextAlign.Center, lineHeight = 23.sp)
                }
            }
        }

        Column(Modifier.padding(start = 20.dp, end = 20.dp, bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)) {
                slides.indices.forEach { n ->
                    val w by animateDpAsState(if (n == i) 24.dp else 8.dp, label = "dot")
                    Box(Modifier.height(8.dp).width(w).clip(CircleShape).background(if (n == i) Kliq.Lima else Color.White.copy(alpha = .25f)))
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                if (i > 0) {
                    Box(Modifier.size(48.dp).clip(CircleShape).border(1.dp, Kliq.BordaEscura, CircleShape).clickable { i-- }, contentAlignment = Alignment.Center) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, t("Voltar"), Modifier.size(18.dp), tint = Color.White)
                    }
                }
                Row(
                    Modifier.weight(1f).heightIn(min = 48.dp).clip(CircleShape).background(Kliq.Lima).clickable { if (last) onClose() else i++ }
                        .padding(start = 20.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(if (last) t("Começar a usar") else t("Próximo"), color = Kliq.Noite, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                    Box(Modifier.size(36.dp).clip(CircleShape).background(Kliq.Noite), contentAlignment = Alignment.Center) {
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(16.dp), tint = Kliq.Lima)
                    }
                }
            }
        }
    }
}
