package com.kliq.manager.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Schedule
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Api
import com.kliq.manager.data.Establishment
import com.kliq.manager.data.Hour
import com.kliq.manager.data.Session
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.WEEK_ORDER
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.toMin
import com.kliq.manager.i18n.todayLocal
import com.kliq.manager.i18n.weekdayName
import com.kliq.manager.i18n.weekdayOf
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.DarkCard
import com.kliq.manager.ui.components.KSwitch
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.ReadOnlyNote
import com.kliq.manager.ui.components.TimeSelect
import com.kliq.manager.ui.components.Tone
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

// Janela da régua visual de cada dia: 6h às 23h
private const val RULER_START = 6 * 60
private const val RULER_END = 23 * 60

@Serializable
private data class HoursBody(val hours: List<Hour>)

@Composable
fun HoursScreen() {
    val isAdmin = Session.isAdmin
    var hours by remember { mutableStateOf(Session.establishment?.hours ?: emptyList()) }
    var msg by remember { mutableStateOf<Pair<Tone, String>?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val today = weekdayOf(todayLocal())
    I18n.lang

    fun set(wd: Int, f: (Hour) -> Hour) { hours = hours.map { if (it.weekday == wd) f(it) else it } }
    val open = hours.filter { it.isOpen }
    val weeklyMin = open.sumOf { maxOf(0, toMin(it.close) - toMin(it.open)) }

    /** Copia o horário de segunda para os outros dias de terça a sexta */
    fun copyMonday() {
        val mon = hours.first { it.weekday == 1 }
        hours = hours.map { if (it.weekday in 2..5) it.copy(isOpen = mon.isOpen, open = mon.open, close = mon.close) else it }
    }

    fun submit() {
        busy = true
        msg = null
        scope.launch {
            try {
                Session.establishment = Api.send<Establishment, HoursBody>("/establishment/hours", "PUT", HoursBody(hours))
                msg = Tone.Success to t("Horário de funcionamento salvo.")
            } catch (e: Exception) {
                msg = Tone.Error to e.userMessage(t("Não foi possível salvar."))
            } finally {
                busy = false
            }
        }
    }

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = t("Funcionamento"),
            title = t("Dias e horários"),
            description = t("Os clientes só conseguem agendar dentro deste horário e da escala de cada profissional."),
            actions = if (isAdmin) ({ PrimaryButton(if (busy) t("Salvando…") else t("Salvar horários"), ::submit, icon = Icons.Filled.Check, busy = busy) }) else null,
        )
    }
    if (!isAdmin) Box(Modifier.enter(1)) { ReadOnlyNote() }

    // Resumo da semana
    DarkCard(Modifier.fillMaxWidth().enter(0, stagger = true)) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Kliq.Musgo), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.Schedule, null, Modifier.size(18.dp), tint = Kliq.Lima)
            }
            Text(t("Aberto por semana"), Modifier.padding(top = 12.dp), fontSize = 14.sp, color = Kliq.SalviaClara)
            Text("${weeklyMin / 60}h${if (weeklyMin % 60 != 0) (weeklyMin % 60).toString().padStart(2, '0') else ""}", fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 36.sp, color = Kliq.Lima)
            Text(t("em {n} dia(s)", "n" to open.size), fontSize = 14.sp, color = Kliq.SalviaClara)
        }
        if (isAdmin) {
            Row(
                Modifier.padding(top = 20.dp).fillMaxWidth().heightIn(min = 44.dp).clip(CircleShape).border(1.dp, Kliq.BordaEscura, CircleShape).clickable(onClick = ::copyMonday),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            ) {
                Icon(Icons.Filled.ContentCopy, null, Modifier.size(15.dp), tint = Color.White)
                Text(t("Copiar segunda para ter–sex"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }
    }

    WEEK_ORDER.forEachIndexed { i, wd ->
        val h = hours.firstOrNull { it.weekday == wd } ?: return@forEachIndexed
        val shape = RoundedCornerShape(20.dp)
        Column(
            Modifier
                .fillMaxWidth()
                .enter(i + 1, stagger = true)
                .clip(shape)
                .background(if (h.isOpen) Color.White else Color.White.copy(alpha = .5f))
                .then(
                    if (h.isOpen) Modifier.border(1.dp, Kliq.Borda, shape)
                    else Modifier.drawBehind {
                        drawRoundRect(Kliq.BordaForte, cornerRadius = androidx.compose.ui.geometry.CornerRadius(20.dp.toPx()), style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f))))
                    },
                )
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text(weekdayName(wd), fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 18.sp)
                    if (wd == today) Text(t("Hoje"), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Floresta)
                }
                // Interruptor aberto/fechado
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(if (h.isOpen) t("Aberto") else t("Fechado"), fontSize = 14.sp, fontWeight = FontWeight.Medium, color = if (h.isOpen) Kliq.Floresta else Kliq.Ardosia)
                    KSwitch(h.isOpen, { on -> set(wd) { it.copy(isOpen = on) } }, enabled = isAdmin)
                }
            }
            if (h.isOpen) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TimeSelect(h.open, { v -> set(wd) { it.copy(open = v) } }, Modifier.weight(1f), t("Abre"), enabled = isAdmin)
                    TimeSelect(h.close, { v -> set(wd) { it.copy(close = v) } }, Modifier.weight(1f), t("Fecha"), enabled = isAdmin)
                }
                // Régua do dia: 6h às 23h
                val start = (toMin(h.open) - RULER_START).toFloat() / (RULER_END - RULER_START)
                val width = (toMin(h.close) - toMin(h.open)).toFloat() / (RULER_END - RULER_START)
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    BoxWithConstraints(Modifier.fillMaxWidth().height(10.dp).clip(CircleShape).background(Kliq.Broto)) {
                        val s = start.coerceAtLeast(0f)
                        val w = width.coerceIn(0f, 1f - s)
                        Box(Modifier.offset(x = maxWidth * s).width(maxWidth * w).height(10.dp).clip(CircleShape).background(Kliq.Floresta))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        listOf("6h", "12h", "18h", "23h").forEach { Text(it, fontSize = 10.sp, color = Kliq.Salvia) }
                    }
                }
            } else {
                Text(t("Sem agendamentos neste dia."), fontSize = 14.sp, color = Kliq.Ardosia)
            }
        }
    }

    msg?.let { AlertBox(it.second, it.first) }
    if (isAdmin) PrimaryButton(if (busy) t("Salvando…") else t("Salvar horários"), ::submit, Modifier.fillMaxWidth(), icon = Icons.Filled.Check, busy = busy, spread = true)
}
