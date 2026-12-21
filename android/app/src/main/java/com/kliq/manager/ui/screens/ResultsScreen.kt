package com.kliq.manager.ui.screens

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCut
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Percent
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Api
import com.kliq.manager.data.Report
import com.kliq.manager.data.ReportMonth
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.WEEK_ORDER
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.monthLong
import com.kliq.manager.i18n.monthShort
import com.kliq.manager.i18n.num
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.weekdayShort
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Avatar
import com.kliq.manager.ui.components.EaseKliq
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.SecondaryButton
import com.kliq.manager.ui.components.SectionTitle
import com.kliq.manager.ui.components.Segmented
import com.kliq.manager.ui.components.Spinner
import com.kliq.manager.ui.components.Tile
import com.kliq.manager.ui.components.TileGrid
import com.kliq.manager.ui.components.TileStyle
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlin.math.ceil

private val PERIODS = listOf(1, 3, 6)
private fun pct(v: Double) = "${num(v * 100)}%"
/** Valores grandes encurtados para rótulos de gráfico: R$ 13,4 mil */
private fun brlShort(cents: Int): String {
    val v = cents / 100.0
    return if (v >= 1000) t("R$ {n} mil", "n" to num(v / 1000)) else brl(cents)
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ResultsScreen() {
    var months by remember { mutableIntStateOf(6) }
    var data by remember { mutableStateOf<Report?>(null) }
    var error by remember { mutableStateOf("") }
    var showTable by remember { mutableStateOf(false) }
    var series by remember { mutableStateOf(setOf("services", "products")) }
    I18n.lang
    val showS = "services" in series
    val showP = "products" in series
    fun visibleTotal(m: ReportMonth) = (if (showS) m.servicesCents else 0) + (if (showP) m.productsCents else 0)

    LaunchedEffect(months) {
        data = null
        try { data = Api.get<Report>("/reports?months=$months") } catch (e: Exception) { error = e.userMessage() }
    }

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = t("Resultados"),
            title = t("Como o seu negócio está indo"),
            description = t("Serviços realizados e produtos vendidos, com no máximo seis meses de histórico."),
            actions = {
                Segmented(PERIODS.map { if (it == 1) t("Este mês") else t("{n} meses", "n" to it) }, PERIODS.indexOf(months), { months = PERIODS[it] }, fontSize = 14.sp)
            },
        )
    }
    if (error.isNotEmpty()) AlertBox(error)

    val d = data
    if (d == null) {
        Spinner(t("Calculando resultados…"))
        return
    }

    // Comparação: último mês fechado vs. o anterior
    val full = d.months.dropLast(1)
    val last = full.lastOrNull()
    val prev = full.getOrNull(full.size - 2)
    val growth = if (last != null && prev != null) (last.servicesCents + last.productsCents).toDouble() / maxOf(1, prev.servicesCents + prev.productsCents) - 1 else null

    // Faturamento total ocupa a linha inteira; os outros cinco em duas colunas
    Tile(
        TileStyle.Dark, Icons.Filled.AccountBalanceWallet, t("Faturamento total"), brl(d.totals.revenueCents), "", Modifier.fillMaxWidth().enter(0, stagger = true),
        captionContent = {
            if (growth != null && last != null && prev != null) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(if (growth >= 0) Icons.Filled.ArrowUpward else Icons.Filled.ArrowDownward, null, Modifier.size(14.dp), tint = if (growth >= 0) Kliq.Lima else Color(0xFFF4A38C))
                    Text("${if (growth >= 0) "+" else ""}${pct(growth)}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    Text(t("em {month} vs. {prev}", "month" to monthLong(last.month), "prev" to monthLong(prev.month)), fontSize = 12.sp, color = Kliq.SalviaClara)
                }
            }
        },
    )
    TileGrid(5) { i, m ->
        when (i) {
            0 -> Tile(TileStyle.Green, Icons.Filled.ContentCut, t("Serviços"), brl(d.totals.servicesCents), t("{n} atendimentos", "n" to d.totals.servicesCount), m)
            1 -> Tile(TileStyle.Lime, Icons.Filled.Inventory2, t("Produtos"), brl(d.totals.productsCents), t("{n} unidades vendidas", "n" to d.totals.productsUnits), m)
            2 -> Tile(TileStyle.Slate, Icons.Filled.Receipt, t("Ticket médio"), brl(d.totals.avgTicketCents), t("por atendimento"), m)
            3 -> Tile(TileStyle.Broto, Icons.Filled.Groups, t("Clientes atendidos"), "${d.totals.uniqueCustomers}", t("pessoas diferentes"), m)
            else -> Tile(TileStyle.White, Icons.Filled.Percent, t("Cancelamentos"), pct(d.totals.cancelRate), t("dos agendamentos"), m)
        }
    }

    // Faturamento por mês
    KCard(Modifier.fillMaxWidth().enter(1)) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 20.dp)) {
            SectionTitle(t("Faturamento por mês"), Icons.Filled.BarChart)
            Text(t("Toque em uma série para mostrar ou esconder."), fontSize = 12.sp, color = Kliq.Ardosia)
            FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SeriesChip("services", t("Serviços"), Kliq.SeriesServices, series) { series = it }
                SeriesChip("products", t("Produtos"), Kliq.SeriesProducts, series) { series = it }
            }
            SecondaryButton(if (showTable) t("Ver gráfico") else t("Ver tabela"), { showTable = !showTable }, Modifier.padding(top = 8.dp), icon = Icons.Filled.TableChart, minHeight = 38.dp)
        }
        if (showTable) {
            MonthsTable(d.months, showS, showP, ::visibleTotal)
        } else {
            val max = maxOf(1, d.months.maxOfOrNull { visibleTotal(it) } ?: 1)
            StackedRows(d.months.mapIndexed { i, m ->
                StackPoint(
                    label = monthShort(m.month) + if (i == d.months.size - 1) "*" else "",
                    total = brlShort(visibleTotal(m)),
                    parts = buildList {
                        if (showS) add(Part(t("Serviços"), m.servicesCents, Kliq.SeriesServices, "${brl(m.servicesCents)} · ${t("{n} atend.", "n" to m.servicesCount)}"))
                        if (showP) add(Part(t("Produtos"), m.productsCents, Kliq.SeriesProducts, "${brl(m.productsCents)} · ${t("{n} un.", "n" to m.productsUnits)}"))
                    },
                    extra = if (m.cancelled > 0) t("{n} cancelamento(s)", "n" to m.cancelled) else null,
                )
            }, max)
        }
        Text(t("* mês atual, até hoje."), Modifier.padding(top = 12.dp), fontSize = 12.sp, color = Kliq.Salvia)
    }

    KCard(Modifier.fillMaxWidth().enter(2)) {
        SectionTitle(t("Serviços que mais faturam"), Icons.Filled.ContentCut, Modifier.padding(bottom = 20.dp))
        HBarList(d.byService.map { Bar(it.name, it.revenueCents, brl(it.revenueCents), "${it.count}×") })
    }
    KCard(Modifier.fillMaxWidth().enter(2)) {
        SectionTitle(t("Produtos mais vendidos"), Icons.Filled.Inventory2, Modifier.padding(bottom = 20.dp))
        HBarList(d.byProduct.map { Bar(it.name, it.revenueCents, brl(it.revenueCents), t("{n} un.", "n" to it.units)) }, empty = t("Nenhuma venda de produto no período."))
    }

    // Serviços × profissionais
    KCard(Modifier.fillMaxWidth().enter(3)) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 16.dp)) {
            SectionTitle(t("Serviços × profissionais"), Icons.Filled.Groups)
            Muted(t("Quantos atendimentos cada profissional fez de cada serviço, e quanto isso faturou."))
        }
        if (d.matrix.services.isNotEmpty()) Heatmap(d)
        else Muted(t("Nenhum atendimento no período."), Modifier.fillMaxWidth().padding(vertical = 24.dp), align = TextAlign.Center)
    }

    KCard(Modifier.fillMaxWidth().enter(4)) {
        SectionTitle(t("Faturamento por profissional"), Icons.Filled.AccountBalanceWallet, Modifier.padding(bottom = 20.dp))
        HBarList(d.byProfessional.map {
            Bar(it.name, it.revenueCents, brl(it.revenueCents), "${t("{n} atend.", "n" to it.count)} · ${pct(it.revenueCents.toDouble() / maxOf(1, d.totals.servicesCents))}", avatar = true)
        })
    }
    KCard(Modifier.fillMaxWidth().enter(4)) {
        SectionTitle(t("Dias mais movimentados"), Icons.Filled.CalendarMonth, Modifier.padding(bottom = 20.dp))
        HBarList(WEEK_ORDER.map { wd -> Bar(weekdayShort(wd), d.weekdays.getOrElse(wd) { 0 }, t("{n} atend.", "n" to d.weekdays.getOrElse(wd) { 0 })) }.filter { it.value > 0 })
    }
}

/* ======================= Gráficos ======================= */

/** Legenda que filtra: cada série é um chip que liga/desliga; sempre sobra pelo menos uma */
@Composable
private fun SeriesChip(key: String, label: String, color: Color, value: Set<String>, onChange: (Set<String>) -> Unit) {
    val on = key in value
    val last = on && value.size == 1
    Row(
        Modifier
            .heightIn(min = 36.dp)
            .clip(CircleShape)
            .background(if (on) Color.White else Color.Transparent)
            .border(1.5.dp, if (on) Kliq.Noite.copy(alpha = .15f) else Kliq.BordaForte, CircleShape)
            .clickable(enabled = !last) { onChange(if (on) value - key else value + key) }
            .padding(start = 6.dp, end = 14.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            Modifier.size(24.dp).clip(CircleShape).background(if (on) color else Color.Transparent).border(2.dp, color, CircleShape),
            contentAlignment = Alignment.Center,
        ) { if (on) Icon(Icons.Filled.Check, null, Modifier.size(13.dp), tint = Color.White) }
        Text(label, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (on) Kliq.Noite else Kliq.Salvia)
    }
}

private data class Part(val name: String, val value: Int, val color: Color, val display: String)
private data class StackPoint(val label: String, val total: String, val parts: List<Part>, val extra: String?)

/** Versão celular das barras empilhadas: uma linha por mês; tocar abre o detalhe */
@Composable
private fun StackedRows(data: List<StackPoint>, max: Int) {
    var open by remember { mutableStateOf<Int?>(null) }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        data.forEachIndexed { i, d ->
            val sum = d.parts.sumOf { it.value }
            val isOpen = open == i
            // barras crescem ao aparecer
            val grow = remember { Animatable(0f) }
            LaunchedEffect(Unit) { grow.animateTo(1f, tween(700, delayMillis = 60 * i, easing = EaseKliq)) }
            val rot by animateFloatAsState(if (isOpen) 180f else 0f, label = "chev")
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if (isOpen) Kliq.Nevoa else Color.Transparent).animateContentSize()) {
                Row(
                    Modifier.fillMaxWidth().heightIn(min = 44.dp).clickable { open = if (isOpen) null else i }.padding(horizontal = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(d.label.replaceFirstChar { it.uppercase() }, Modifier.width(38.dp), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Ardosia)
                    Box(Modifier.weight(1f)) {
                        Row(Modifier.fillMaxWidth(maxOf(.02f, sum.toFloat() / max) * grow.value).height(14.dp).clip(RoundedCornerShape(topEnd = 4.dp, bottomEnd = 4.dp)), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            d.parts.filter { it.value > 0 }.forEach { p -> Box(Modifier.weight(p.value.toFloat()).fillMaxHeight().background(p.color)) }
                        }
                    }
                    Text(d.total, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Icon(Icons.Filled.ExpandMore, null, Modifier.size(15.dp).rotate(rot), tint = Kliq.Salvia)
                }
                if (isOpen) {
                    Column(Modifier.padding(start = 12.dp, end = 12.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        d.parts.forEach { p ->
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(Modifier.size(8.dp).clip(RoundedCornerShape(2.dp)).background(p.color))
                                    Text(p.name, fontSize = 12.sp, color = Kliq.Ardosia)
                                }
                                Text(p.display, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            }
                        }
                        if (d.extra != null) Text(d.extra, fontSize = 12.sp, color = Kliq.Ardosia)
                    }
                }
            }
        }
    }
}

@Composable
private fun MonthsTable(months: List<ReportMonth>, showS: Boolean, showP: Boolean, total: (ReportMonth) -> Int) {
    val cols = buildList {
        add(t("Mês"))
        if (showS) { add(t("Atendimentos")); add(t("Serviços")) }
        if (showP) { add(t("Unid. vendidas")); add(t("Produtos")) }
        add(t("Total"))
    }
    Column(Modifier.horizontalScroll(rememberScrollState())) {
        Row(Modifier.padding(vertical = 8.dp)) {
            cols.forEachIndexed { i, c -> Text(c, Modifier.width(if (i == 0) 96.dp else 104.dp), fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia, textAlign = if (i == 0) TextAlign.Start else TextAlign.End) }
        }
        Box(Modifier.width((96 + 104 * (cols.size - 1)).dp).height(1.dp).background(Kliq.Borda))
        months.forEach { m ->
            val cells = buildList {
                add(monthLong(m.month).replaceFirstChar { it.uppercase() })
                if (showS) { add("${m.servicesCount}"); add(brl(m.servicesCents)) }
                if (showP) { add("${m.productsUnits}"); add(brl(m.productsCents)) }
                add(brl(total(m)))
            }
            Row(Modifier.padding(vertical = 10.dp)) {
                cells.forEachIndexed { i, c ->
                    Text(c, Modifier.width(if (i == 0) 96.dp else 104.dp), fontSize = 14.sp, fontWeight = if (i == cells.size - 1) FontWeight.SemiBold else FontWeight.Normal, textAlign = if (i == 0) TextAlign.Start else TextAlign.End)
                }
            }
            Box(Modifier.width((96 + 104 * (cols.size - 1)).dp).height(1.dp).background(Kliq.Borda))
        }
    }
}

private data class Bar(val label: String, val value: Int, val display: String, val sub: String? = null, val avatar: Boolean = false)

/** Ranking em barras horizontais (uma série): rótulo, barra e valor */
@Composable
private fun HBarList(items: List<Bar>, color: Color = Kliq.SeriesServices, empty: String? = null) {
    if (items.isEmpty()) {
        Muted(empty ?: t("Sem dados no período."), Modifier.fillMaxWidth().padding(vertical = 24.dp), align = TextAlign.Center)
        return
    }
    val max = maxOf(1, items.maxOf { it.value })
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        items.forEachIndexed { k, i ->
            val grow = remember { Animatable(0f) }
            LaunchedEffect(Unit) { grow.animateTo(1f, tween(700, delayMillis = 50 * k, easing = EaseKliq)) }
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (i.avatar) Avatar(i.label, 26.dp)
                        Text(i.label, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(i.display, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        if (i.sub != null) Text(" ${i.sub}", fontSize = 12.sp, color = Kliq.Ardosia)
                    }
                }
                Box(Modifier.fillMaxWidth().height(10.dp).clip(CircleShape).background(Kliq.Broto)) {
                    Box(Modifier.fillMaxWidth(maxOf(.02f, i.value.toFloat() / max) * grow.value).height(10.dp).clip(CircleShape).background(color))
                }
            }
        }
    }
}

// Rampa sequencial (um tom, claro → escuro) para o mapa de calor
private val RAMP = listOf(Color(0xFFF1F6EC), Color(0xFFD6EAB8), Color(0xFFA6D06E), Color(0xFF5E9E35), Color(0xFF195609))

/** Mapa de calor serviços × profissionais (rola para o lado quando não cabe) */
@Composable
private fun Heatmap(d: Report) {
    val rows = d.matrix.services
    val cols = d.matrix.professionals
    val cell = { sid: String, pid: String -> d.matrix.cells.firstOrNull { it.serviceId == sid && it.professionalId == pid } }
    val max = maxOf(1, d.matrix.cells.maxOfOrNull { it.count } ?: 1)
    Column {
        Column(Modifier.horizontalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Bottom) {
                Text(t("Serviço ↓ · Profissional →"), Modifier.width(120.dp), fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
                cols.forEach { c -> Text(c.name.split(" ").first(), Modifier.width(88.dp), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center) }
            }
            rows.forEach { r ->
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(r.name, Modifier.width(120.dp), fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    cols.forEach { c ->
                        val v = cell(r.id, c.id)
                        val step = if (v != null && v.count > 0) minOf(RAMP.size - 1, ceil(v.count.toDouble() / max * (RAMP.size - 1)).toInt()) else 0
                        val dark = step >= 3
                        Box(
                            Modifier.width(88.dp).height(56.dp).clip(RoundedCornerShape(12.dp))
                                .then(if (v != null) Modifier.background(RAMP[step]) else Modifier.border(1.5.dp, Kliq.Borda, RoundedCornerShape(12.dp))),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (v != null) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("${v.count}×", fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = if (dark) Color.White else Kliq.Noite)
                                    Text(brlShort(v.revenueCents), fontSize = 11.sp, color = if (dark) Color.White.copy(alpha = .85f) else Kliq.Ardosia)
                                }
                            } else Text("—", fontSize = 12.sp, color = Kliq.SalviaClara)
                        }
                    }
                }
            }
        }
        Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(t("menos"), fontSize = 12.sp, color = Kliq.Ardosia)
            RAMP.forEach { Box(Modifier.size(24.dp, 12.dp).clip(RoundedCornerShape(3.dp)).background(it)) }
            Text(t("mais atendimentos"), fontSize = 12.sp, color = Kliq.Ardosia)
        }
    }
}
