package com.kliq.manager.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.EventAvailable
import androidx.compose.material.icons.filled.EventBusy
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.kliq.manager.data.Api
import com.kliq.manager.data.Appointment
import com.kliq.manager.data.Professional
import com.kliq.manager.data.Service
import com.kliq.manager.data.Push
import com.kliq.manager.data.Session
import com.kliq.manager.data.Slot
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.Bold
import com.kliq.manager.i18n.EMAIL_RE
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.addDays
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.longDate
import com.kliq.manager.i18n.maskPhone
import com.kliq.manager.i18n.monthName
import com.kliq.manager.i18n.monthRange
import com.kliq.manager.i18n.nowMinutes
import com.kliq.manager.i18n.onlyDigits
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.toMin
import com.kliq.manager.i18n.todayLocal
import com.kliq.manager.i18n.tr
import com.kliq.manager.i18n.weekdayOf
import com.kliq.manager.i18n.weekdaysShort
import com.kliq.manager.ui.admin.Section
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Avatar
import com.kliq.manager.ui.components.ConfirmHost
import com.kliq.manager.ui.components.EmptyState
import com.kliq.manager.ui.components.IconCircle
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.KField
import com.kliq.manager.ui.components.KModal
import com.kliq.manager.ui.components.LinkText
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.Pill
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.SectionTitle
import com.kliq.manager.ui.components.Segmented
import com.kliq.manager.ui.components.SelectField
import com.kliq.manager.ui.components.Spinner
import com.kliq.manager.ui.components.Tile
import com.kliq.manager.ui.components.TileGrid
import com.kliq.manager.ui.components.TileStyle
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.components.rememberConfirm
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.net.URLEncoder

const val PAGE_SIZE = 10

/** Filtro de período da agenda: hoje, semana, mês, todos ou um dia escolhido no calendário */
sealed interface Period {
    data object Today : Period
    data object Week : Period
    data object Month : Period
    data object All : Period
    data class Day(val date: String) : Period
}

private val PERIODS = listOf(Period.Today to "Hoje", Period.Week to "Esta semana", Period.Month to "Este mês", Period.All to "Todos")

/** Intervalo [de, até] de cada filtro. A semana vai de domingo a sábado, como o calendário. */
fun periodRange(p: Period, today: String): Pair<String, String> = when (p) {
    Period.Today -> today to today
    Period.Week -> addDays(today, -weekdayOf(today)).let { it to addDays(it, 6) }
    Period.Month -> monthRange(today)
    Period.All -> "2000-01-01" to "2099-12-31"
    is Period.Day -> p.date to p.date
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AgendaScreen(onNavigate: (Section) -> Unit) {
    // Profissional: só leitura e só os próprios agendamentos (o servidor já filtra)
    val isAdmin = Session.isAdmin
    val today = remember { todayLocal() }
    var period by remember { mutableStateOf<Period>(Period.Today) }
    var proFilter by rememberSaveable { mutableStateOf("") }
    var page by remember { mutableIntStateOf(1) }
    var calOffset by rememberSaveable { mutableIntStateOf(0) }
    var appts by remember { mutableStateOf<List<Appointment>>(emptyList()) }
    var monthAppts by remember { mutableStateOf<List<Appointment>>(emptyList()) }
    var pros by remember { mutableStateOf<List<Professional>>(emptyList()) }
    var services by remember { mutableStateOf<List<Service>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf("") }
    var creating by remember { mutableStateOf(false) }
    var reload by remember { mutableIntStateOf(0) }
    val confirm = rememberConfirm()
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    I18n.lang // redesenha ao trocar de idioma

    // Veio de uma notificação: abre o dia do agendamento (e o mês dele no calendário)
    val pushDate = Push.openDate
    LaunchedEffect(pushDate) {
        if (pushDate == null) return@LaunchedEffect
        runCatching {
            val d = java.time.YearMonth.from(java.time.LocalDate.parse(pushDate))
            calOffset = java.time.temporal.ChronoUnit.MONTHS.between(java.time.YearMonth.from(java.time.LocalDate.parse(today)), d).toInt()
            period = Period.Day(pushDate)
        }
        Push.openDate = null
    }
    // Push recebido com o app aberto: recarrega
    LaunchedEffect(Push.tick) { if (Push.tick > 0) reload++ }
    // Voltou para o app (outro app, tela bloqueada, sem sinal por um tempo): busca a agenda de novo.
    // O primeiro ON_RESUME chega junto com a tela e é pulado, porque a carga inicial já acontece abaixo.
    var resumedOnce by remember { mutableStateOf(false) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (resumedOnce) reload++ else resumedOnce = true
    }

    val (from, to) = periodRange(period, today)
    val (calFrom, calTo) = monthRange(today, calOffset)

    LaunchedEffect(from, to, calFrom, calTo, isAdmin, reload) {
        error = ""
        try {
            coroutineScope {
                val a = async { Api.get<List<Appointment>>("/appointments?from=$from&to=$to") }
                val m = async { Api.get<List<Appointment>>("/appointments?from=$calFrom&to=$calTo") }
                val p = async { if (isAdmin) Api.get<List<Professional>>("/professionals") else emptyList() }
                val s = async { if (isAdmin) Api.get<List<Service>>("/services") else emptyList() }
                appts = a.await(); monthAppts = m.await(); pros = p.await(); services = s.await()
            }
        } catch (e: Exception) {
            error = e.userMessage(t("Erro ao carregar a agenda."))
        } finally {
            loading = false
        }
    }
    // Volta à página 1 quando o filtro muda
    LaunchedEffect(from, to, proFilter) { page = 1 }

    val visible = if (proFilter.isNotEmpty()) appts.filter { it.professional.id == proFilter } else appts
    val confirmed = visible.filter { it.confirmed }
    val cancelled = visible.size - confirmed.size
    val revenue = confirmed.sumOf { it.priceCents }
    val now = nowMinutes()
    val next = confirmed.firstOrNull { it.date > today || (it.date == today && toMin(it.end) > now) }

    val pages = maxOf(1, (visible.size + PAGE_SIZE - 1) / PAGE_SIZE)
    val current = minOf(page, pages)
    val pageItems = visible.drop((current - 1) * PAGE_SIZE).take(PAGE_SIZE)
    val byDay = pageItems.groupBy { it.date }.entries.toList()

    val label = when (val p = period) {
        is Period.Day -> longDate(p.date)
        Period.Today -> t("hoje")
        Period.Week -> t("nesta semana")
        Period.Month -> t("neste mês")
        Period.All -> t("no total")
    }

    fun cancel(a: Appointment) = scope.launch {
        val ok = confirm.ask(
            t("Cancelar agendamento?"),
            tr("O agendamento de {name} em {date}, às {time}, será cancelado e o horário volta a ficar livre.", "name" to Bold(a.customerName), "date" to longDate(a.date), "time" to a.start),
            t("Cancelar agendamento"),
        )
        if (!ok) return@launch
        try {
            Api.call("/appointments/${a.id}/cancel", "PATCH")
            reload++
        } catch (e: Exception) {
            error = e.userMessage()
        }
    }

    val ready = !isAdmin || (pros.isNotEmpty() && services.isNotEmpty())

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = if (isAdmin) t("Agenda") else t("Minha agenda"),
            title = if (isAdmin) t("Seus agendamentos") else t("Seus atendimentos"),
            description = if (isAdmin) t("Filtre por período ou profissional e use o calendário para ver o mês inteiro e o próximo.")
            else t("Sua agenda completa, inclusive os cancelados. Use o calendário para ver o mês inteiro e o próximo."),
            actions = if (isAdmin) ({
                PrimaryButton(t("Novo agendamento"), { creating = true }, icon = Icons.Filled.Add, enabled = ready && !loading)
            }) else null,
        )
    }

    if (error.isNotEmpty()) AlertBox(error)

    when {
        loading -> Spinner()
        !ready -> Box(Modifier.enter(1)) {
            EmptyState(t("Vamos montar a sua agenda")) {
                // O trecho em negrito leva para Equipe e serviços (o link do site)
                Muted(
                    tr("Cadastre seus {link} para começar a receber agendamentos.", "link" to Bold(t("serviços e profissionais"))),
                    Modifier.clickable { onNavigate(Section.EQUIPE) },
                    align = TextAlign.Center,
                )
                LinkText(t("Equipe e serviços") + " →", { onNavigate(Section.EQUIPE) })
            }
        }
        else -> {
            // Filtros
            Column(Modifier.enter(1), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Segmented(PERIODS.map { t(it.second) }, PERIODS.indexOfFirst { it.first == period }, { period = PERIODS[it].first }, Modifier.fillMaxWidth(), fill = true)
                val p = period
                if (p is Period.Day) {
                    Row(
                        Modifier.heightIn(min = 38.dp).clip(CircleShape).background(Kliq.Lima).padding(start = 16.dp, end = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(longDate(p.date), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Box(Modifier.size(32.dp).clip(CircleShape).clickable { period = Period.Today }, contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.Close, t("Limpar dia escolhido"), Modifier.size(15.dp))
                        }
                    }
                }
                if (isAdmin) {
                    val opts = listOf<Professional?>(null) + pros
                    SelectField(opts, pros.firstOrNull { it.id == proFilter }, { proFilter = it?.id ?: "" }, { it?.name ?: t("Todos os profissionais") },
                        Modifier.fillMaxWidth(), placeholder = t("Todos os profissionais"), pill = true, minHeight = 44.dp)
                }
            }

            // Métricas do período
            TileGrid(4) { i, m ->
                when (i) {
                    0 -> Tile(TileStyle.Green, Icons.Filled.EventAvailable, t("Agendamentos"), "${confirmed.size}", t("confirmados {label}", "label" to label), m)
                    1 -> Tile(TileStyle.Lime, Icons.Filled.AccountBalanceWallet, t("Receita prevista"), brl(revenue), t("pagamento no local"), m)
                    2 -> Tile(TileStyle.Slate, Icons.Filled.EventBusy, t("Cancelados"), "$cancelled", t("{n} pelo cliente", "n" to visible.count { it.cancelledByCustomer }), m)
                    else -> Tile(
                        TileStyle.Dark, Icons.Filled.Schedule, t("Próximo atendimento"), next?.start ?: "—",
                        if (next != null) "${if (next.date == today) t("Hoje") else longDate(next.date)} · ${next.customerName}" else t("nada pendente {label}", "label" to label), m,
                    )
                }
            }

            // Lista do período, agrupada por dia
            KCard(Modifier.fillMaxWidth().enter(2)) {
                Row(Modifier.fillMaxWidth().padding(bottom = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    SectionTitle(t("Agendamentos"), Icons.Filled.CalendarMonth)
                    Muted("${visible.size} $label", Modifier.padding(start = 8.dp), maxLines = 1)
                }
                if (byDay.isEmpty()) {
                    Muted(t("Nenhum agendamento {label}.", "label" to label), Modifier.fillMaxWidth().padding(vertical = 40.dp), align = TextAlign.Center)
                } else {
                    byDay.forEach { (date, items) ->
                        Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 8.dp)) {
                            Text(
                                (if (date == today) "${t("Hoje")} · ${longDate(date)}" else longDate(date)).uppercase(I18n.locale),
                                fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.4.sp, color = Kliq.Ardosia,
                            )
                        }
                        Box(Modifier.fillMaxWidth().heightIn(min = 1.dp).background(Kliq.Borda))
                        items.forEachIndexed { idx, a ->
                            if (idx > 0) Box(Modifier.fillMaxWidth().heightIn(min = 1.dp).background(Kliq.Borda))
                            AppointmentRow(
                                a, showPro = isAdmin,
                                onCall = { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:+55${a.customerPhone}"))) },
                                onCancel = if (isAdmin) ({ cancel(a) }) else null,
                            )
                        }
                    }
                }
                if (pages > 1) {
                    Box(Modifier.fillMaxWidth().padding(top = 16.dp).heightIn(min = 1.dp).background(Kliq.Borda))
                    Column(Modifier.padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Muted(tr("Mostrando {range} de {total}", "range" to Bold("${(current - 1) * PAGE_SIZE + 1}–${(current - 1) * PAGE_SIZE + pageItems.size}"), "total" to visible.size))
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            IconCircle(Icons.Filled.ChevronLeft, t("Página anterior"), { page = current - 1 }, size = 40.dp, enabled = current > 1)
                            Text(t("Página {n} de {total}", "n" to current, "total" to pages), Modifier.width(110.dp), textAlign = TextAlign.Center, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            IconCircle(Icons.Filled.ChevronRight, t("Próxima página"), { page = current + 1 }, size = 40.dp, enabled = current < pages)
                        }
                    }
                }
            }

            // Calendário: mês atual e o próximo
            MonthCalendar(
                today = today,
                offset = calOffset,
                onOffset = { calOffset = it },
                appts = if (proFilter.isNotEmpty()) monthAppts.filter { it.professional.id == proFilter } else monthAppts,
                selected = (period as? Period.Day)?.date,
                onPick = { period = Period.Day(it) },
                modifier = Modifier.enter(3),
            )
        }
    }

    ConfirmHost(confirm)
    KModal(creating, t("Novo agendamento"), { creating = false }) {
        NewAppointment(
            initialDate = (period as? Period.Day)?.date?.takeIf { it >= today } ?: today,
            services = services.filter { it.active },
            pros = pros.filter { it.active },
            onDone = { d ->
                creating = false
                period = Period.Day(d)
                reload++
            },
        )
    }
}

@Composable
private fun AppointmentRow(a: Appointment, showPro: Boolean, onCall: () -> Unit, onCancel: (() -> Unit)?) {
    val off = !a.confirmed
    Column(Modifier.fillMaxWidth().alpha(if (off) .6f else 1f).padding(vertical = 14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(
                Modifier.width(60.dp).clip(RoundedCornerShape(12.dp)).background(if (off) Kliq.Nevoa else Kliq.Broto).padding(vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(a.start, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = if (off) Kliq.Ardosia else Kliq.Floresta, textDecoration = if (off) TextDecoration.LineThrough else null)
                Text(t("até {time}", "time" to a.end), fontSize = 11.sp, color = Kliq.Ardosia)
            }
            Column(Modifier.weight(1f)) {
                Text(a.customerName, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text("${a.service.name} · ${a.code}", fontSize = 14.sp, color = Kliq.Ardosia, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                IconCircle(Icons.Filled.Phone, t("Ligar para {name}", "name" to a.customerName), onCall, size = 36.dp)
                if (!off && onCancel != null) IconCircle(Icons.Filled.Close, t("Cancelar agendamento de {name}", "name" to a.customerName), onCancel, size = 36.dp)
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (showPro) {
                Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Avatar(a.professional.name, 28.dp)
                    Text(a.professional.name, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            } else Spacer(Modifier.weight(1f))
            Pill(
                if (off) (if (a.cancelledByCustomer) t("Cancelado pelo cliente") else t("Cancelado")) else brl(a.priceCents),
                if (off) Kliq.Ardosia.copy(alpha = .1f) else Kliq.Lima.copy(alpha = .4f),
                if (off) Kliq.Ardosia else Kliq.Noite,
            )
        }
    }
}

@Composable
private fun MonthCalendar(today: String, offset: Int, onOffset: (Int) -> Unit, appts: List<Appointment>, selected: String?, onPick: (String) -> Unit, modifier: Modifier) {
    val (first, last) = monthRange(today, offset)
    val days = last.takeLast(2).toInt()
    val lead = weekdayOf(first)
    val counts = appts.filter { it.confirmed }.groupingBy { it.date }.eachCount()
    val total = counts.values.sum()

    KCard(modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                SectionTitle(monthName(first), Icons.Filled.CalendarMonth)
                Segmented(
                    listOf(t("Este mês"), t("Próximo mês")), offset, onOffset,
                    containerBg = Kliq.Nevoa, border = false, activeBg = Color.White, activeFg = Kliq.Noite, fontSize = 12.sp, height = 34.dp,
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    weekdaysShort().forEach { d ->
                        Text(d.uppercase(I18n.locale), Modifier.weight(1f).padding(bottom = 4.dp), textAlign = TextAlign.Center, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Ardosia, letterSpacing = .8.sp)
                    }
                }
                val cells = List(lead) { null } + (0 until days).map { addDays(first, it) }
                cells.chunked(7).forEach { week ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        for (k in 0 until 7) {
                            val date = week.getOrNull(k)
                            if (date == null) { Spacer(Modifier.weight(1f)); continue }
                            val n = counts[date] ?: 0
                            val isSel = date == selected
                            val isToday = date == today
                            val past = date < today
                            val bg by animateColorAsState(if (isSel) Kliq.Floresta else if (n > 0) Kliq.Broto else Color.Transparent, label = "day")
                            Column(
                                Modifier
                                    .weight(1f)
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(bg)
                                    .then(if (isToday && !isSel) Modifier.border(2.dp, Kliq.Folha, RoundedCornerShape(12.dp)) else Modifier)
                                    .alpha(if (past && !isSel) .5f else 1f)
                                    .clickable { onPick(date) },
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
                            ) {
                                Text("${date.takeLast(2).toInt()}", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (isSel) Color.White else Kliq.Noite)
                                if (n > 0) Text("$n", Modifier.clip(CircleShape).background(if (isSel) Kliq.Lima else Kliq.Floresta).padding(horizontal = 6.dp), fontSize = 10.sp, lineHeight = 16.sp, color = if (isSel) Kliq.Noite else Color.White)
                            }
                        }
                    }
                }
            }
            Muted(tr("{total} agendamento(s) confirmado(s) em {month}. Toque em um dia para ver a lista.", "total" to Bold("$total"), "month" to monthName(first).lowercase(I18n.locale)))
        }
    }
}

@Composable
private fun NewAppointment(initialDate: String, services: List<Service>, pros: List<Professional>, onDone: (String) -> Unit) {
    var serviceId by remember { mutableStateOf(services.firstOrNull()?.id ?: "") }
    var proId by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(initialDate) }
    var time by remember { mutableStateOf("") }
    var slots by remember { mutableStateOf<List<Slot>>(emptyList()) }
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    val eligible = pros.filter { serviceId in it.serviceIds }

    LaunchedEffect(serviceId, proId, date) {
        if (serviceId.isEmpty() || date.isEmpty()) return@LaunchedEffect
        time = ""
        val qs = buildString {
            append("serviceId=").append(URLEncoder.encode(serviceId, "UTF-8")).append("&date=").append(date)
            if (proId.isNotEmpty()) append("&professionalId=").append(URLEncoder.encode(proId, "UTF-8"))
        }
        slots = runCatching { Api.get<List<Slot>>("/appointments/slots?$qs") }.getOrDefault(emptyList())
    }

    val free = slots.filter { it.available }
    val ok = serviceId.isNotEmpty() && date.isNotEmpty() && time.isNotEmpty() && name.trim().length >= 2 && onlyDigits(phone).length >= 10 && EMAIL_RE.matches(email.trim())

    fun submit() {
        busy = true
        error = ""
        scope.launch {
            try {
                Api.call<JsonObject>("/appointments", "POST", buildJsonObject {
                    put("serviceId", serviceId)
                    if (proId.isNotEmpty()) put("professionalId", proId) else put("professionalId", JsonNull)
                    put("date", date)
                    put("time", time)
                    put("customerName", name)
                    put("customerPhone", onlyDigits(phone))
                    put("customerEmail", email.trim())
                })
                onDone(date)
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível agendar."))
            } finally {
                busy = false
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        SelectField(services, services.firstOrNull { it.id == serviceId }, { serviceId = it.id; proId = "" }, { "${it.name} — ${brl(it.priceCents)}" }, Modifier.fillMaxWidth(), t("Serviço"))
        SelectField(listOf<Professional?>(null) + eligible, eligible.firstOrNull { it.id == proId }, { proId = it?.id ?: "" }, { it?.name ?: t("Qualquer um") }, Modifier.fillMaxWidth(), t("Profissional"), placeholder = t("Qualquer um"))
        DateField(date, { date = it }, Modifier.fillMaxWidth(), t("Data"))
        SelectField(free.map { it.time }, time.takeIf { it.isNotEmpty() }, { time = it }, { it }, Modifier.fillMaxWidth(), t("Horário"),
            placeholder = if (free.isNotEmpty()) t("Escolha um horário") else t("Sem horários livres"), enabled = free.isNotEmpty())
        KField(name, { name = it }, label = t("Nome do cliente"))
        KField(phone, { phone = maskPhone(it) }, label = t("Telefone"), placeholder = "(11) 90000-0000", keyboardType = androidx.compose.ui.text.input.KeyboardType.Phone)
        KField(email, { email = it }, label = t("E-mail"), keyboardType = androidx.compose.ui.text.input.KeyboardType.Email)
        if (error.isNotEmpty()) AlertBox(error)
        PrimaryButton(if (busy) t("Agendando…") else t("Agendar"), ::submit, Modifier.align(Alignment.End), icon = Icons.Filled.Add, enabled = ok, busy = busy)
    }
}
