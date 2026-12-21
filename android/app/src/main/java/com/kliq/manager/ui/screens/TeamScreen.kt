package com.kliq.manager.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCut
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.EventBusy
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Api
import com.kliq.manager.data.Billing
import com.kliq.manager.data.EXTRA_PROFESSIONAL_CENTS
import com.kliq.manager.data.DeleteResult
import com.kliq.manager.data.Professional
import com.kliq.manager.data.Service
import com.kliq.manager.data.Shift
import com.kliq.manager.data.TimeOff
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.Bold
import com.kliq.manager.i18n.EMAIL_RE
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.WEEK_ORDER
import com.kliq.manager.i18n.addDays
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.centsToInput
import com.kliq.manager.i18n.dayParts
import com.kliq.manager.i18n.duration
import com.kliq.manager.i18n.longDate
import com.kliq.manager.i18n.maskPhone
import com.kliq.manager.i18n.onlyDigits
import com.kliq.manager.i18n.parsePriceCents
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.todayLocal
import com.kliq.manager.i18n.tr
import com.kliq.manager.i18n.weekdayOf
import com.kliq.manager.i18n.weekdayShort
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Avatar
import com.kliq.manager.ui.components.ConfirmHost
import com.kliq.manager.ui.components.ConfirmState
import com.kliq.manager.ui.components.IconCircle
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.KCheckbox
import com.kliq.manager.ui.components.KField
import com.kliq.manager.ui.components.KModal
import com.kliq.manager.ui.admin.Section
import com.kliq.manager.ui.components.LinkText
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.Pill
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.SecondaryButton
import com.kliq.manager.ui.components.SectionTitle
import com.kliq.manager.ui.components.SelectField
import com.kliq.manager.ui.components.Spinner
import com.kliq.manager.ui.components.Tile
import com.kliq.manager.ui.components.TileGrid
import com.kliq.manager.ui.components.TileStyle
import com.kliq.manager.ui.components.TimeSelect
import com.kliq.manager.ui.components.ToggleChip
import com.kliq.manager.ui.components.Tone
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.components.rememberConfirm
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject

// Tons claros da paleta para os ícones dos serviços (seguem a ordem do catálogo)
private val TINTS = listOf(Kliq.TileLime to Kliq.Floresta, Kliq.TileGreen to Kliq.Floresta, Kliq.TileSlate to Kliq.Ardosia, Kliq.Broto to Kliq.FolhaSimbolo)

private sealed interface Editing {
    data class Svc(val item: Service?) : Editing
    data class Pro(val item: Professional?) : Editing
}

/** Corpo do PUT/POST de profissional (mesmo formato do site) */
internal fun proBody(name: String, phone: String, email: String, active: Boolean, serviceIds: List<String>, shifts: List<Shift>, password: String? = null) = buildJsonObject {
    put("name", name)
    put("phone", phone)
    put("email", email)
    if (password != null) put("password", password)
    put("active", active)
    putJsonArray("serviceIds") { serviceIds.forEach { add(it) } }
    putJsonArray("shifts") { shifts.forEach { s -> addJsonObject { put("weekday", s.weekday); put("start", s.start); put("end", s.end) } } }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TeamScreen(onNavigate: (Section) -> Unit = {}) {
    var services by remember { mutableStateOf<List<Service>?>(null) }
    var pros by remember { mutableStateOf<List<Professional>>(emptyList()) }
    var timeOff by remember { mutableStateOf<List<TimeOff>>(emptyList()) }
    var editing by remember { mutableStateOf<Editing?>(null) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var reload by remember { mutableIntStateOf(0) }
    var limitOpen by remember { mutableStateOf(false) }
    val confirm = rememberConfirm()
    val scope = rememberCoroutineScope()
    I18n.lang
    // Limite da equipe: 5 do plano + vagas extras ativas
    val maxPros = Billing.professionalLimit

    /** Novo profissional: no limite, explica e oferece aumentar a equipe */
    fun addPro() { if (pros.size >= maxPros) limitOpen = true else editing = Editing.Pro(null) }

    LaunchedEffect(Unit) { runCatching { Billing.refresh() } }
    LaunchedEffect(reload) {
        try {
            coroutineScope {
                val s = async { Api.get<List<Service>>("/services") }
                val p = async { Api.get<List<Professional>>("/professionals") }
                val o = async { Api.get<List<TimeOff>>("/professionals/time-off") }
                services = s.await(); pros = p.await(); timeOff = o.await()
            }
        } catch (e: Exception) {
            error = e.userMessage()
        }
    }

    val list = services
    val active = list?.filter { it.active } ?: emptyList()
    val avgPrice = if (active.isNotEmpty()) Math.round(active.sumOf { it.priceCents }.toDouble() / active.size).toInt() else 0
    val maxDuration = maxOf(60, list?.maxOfOrNull { it.durationMin } ?: 0)
    val uncovered = active.filter { s -> pros.none { it.active && s.id in it.serviceIds } }
    val todayDate = todayLocal()
    val today = weekdayOf(todayDate)
    val offToday = timeOff.filter { it.date == todayDate }.map { it.professionalId }.toSet()

    fun removeService(s: Service) = scope.launch {
        val ok = confirm.ask(
            t("Remover serviço?"),
            tr("{name} deixa de aparecer na página de agendamento. Se já tiver atendimentos no histórico, ele é só desativado.", "name" to Bold(s.name)),
            t("Remover serviço"),
        )
        if (!ok) return@launch
        try {
            // Sem corpo = apagado; com { deactivated: true } = só desativado (tem histórico)
            val r = Api.raw("/services/${s.id}", "DELETE")?.let { Api.json.decodeFromString(DeleteResult.serializer(), it) }
            notice = if (r?.deactivated == true) t("\"{name}\" tem agendamentos no histórico, então foi desativado em vez de apagado.", "name" to s.name) else ""
        } catch (e: Exception) {
            error = e.userMessage()
        }
        reload++
    }

    fun removePro(p: Professional) = scope.launch {
        val ok = confirm.ask(
            t("Remover profissional?"),
            tr("{name} sai da equipe, o acesso dele à plataforma é encerrado na hora e todos os agendamentos com esse profissional também são apagados. Não dá para desfazer.", "name" to Bold(p.name)),
            t("Remover profissional"),
        )
        if (!ok) return@launch
        try { Api.call("/professionals/${p.id}", "DELETE") } catch (e: Exception) { error = e.userMessage() }
        reload++
    }

    /** Liga/desliga um serviço para um profissional direto no "Quem faz o quê" */
    fun toggle(p: Professional, serviceId: String) {
        // Cadastros antigos sem e-mail/telefone: completa no formulário antes
        if (p.email.isNullOrEmpty() || p.phone.isNullOrEmpty()) {
            error = t("Complete o e-mail e o telefone de {name} para continuar.", "name" to p.name)
            editing = Editing.Pro(p)
            return
        }
        val ids = if (serviceId in p.serviceIds) p.serviceIds - serviceId else p.serviceIds + serviceId
        pros = pros.map { if (it.id == p.id) it.copy(serviceIds = ids) else it }
        scope.launch {
            try {
                Api.call<JsonObject>("/professionals/${p.id}", "PUT", proBody(p.name, p.phone, p.email, p.active, ids, p.shifts))
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível atualizar."))
                reload++
            }
        }
    }

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = t("Equipe e serviços"),
            title = t("O que você oferece e quem faz"),
            description = t("Catálogo de serviços, profissionais e quem atende cada serviço, tudo numa tela."),
            actions = {
                SecondaryButton(t("Novo serviço"), { editing = Editing.Svc(null) }, icon = Icons.Filled.Add)
                PrimaryButton(t("Adicionar profissional"), ::addPro, icon = Icons.Filled.PersonAdd)
            },
        )
    }
    if (error.isNotEmpty()) AlertBox(error)
    if (notice.isNotEmpty()) AlertBox(notice, Tone.Success)

    if (list == null) {
        Spinner()
    } else {
        TileGrid(4) { i, m ->
            when (i) {
                0 -> Tile(TileStyle.Green, Icons.Filled.ContentCut, t("Serviços ativos"), "${active.size}", t("{n} inativo(s)", "n" to list.size - active.size), m)
                1 -> Tile(TileStyle.Lime, Icons.Filled.AccountBalanceWallet, t("Preço médio"), brl(avgPrice), t("entre os serviços ativos"), m)
                2 -> Tile(TileStyle.Slate, Icons.Filled.Groups, t("Profissionais"), "${pros.size}", t("{n} na escala hoje", "n" to pros.count { p -> p.shifts.any { it.weekday == today } }), m,
                    valueSuffix = t("de {total}", "total" to maxPros))
                else -> Tile(TileStyle.Dark, Icons.Filled.Check, t("Cobertura"), "${active.size - uncovered.size}/${active.size}",
                    if (uncovered.isNotEmpty()) t("{n} serviço(s) sem ninguém", "n" to uncovered.size) else t("todo serviço tem profissional"), m)
            }
        }

        // Catálogo de serviços
        KCard(Modifier.fillMaxWidth().enter(1)) {
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                SectionTitle(t("Serviços"), Icons.Filled.ContentCut)
                LinkText("+ ${t("Adicionar")}", { editing = Editing.Svc(null) })
            }
            if (list.isEmpty()) Muted(t("Nenhum serviço ainda. Cadastre o primeiro para abrir a agenda."), Modifier.fillMaxWidth().padding(vertical = 32.dp), align = TextAlign.Center)
            list.forEachIndexed { i, s ->
                if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                val who = pros.filter { s.id in it.serviceIds }
                val (tintBg, tintFg) = TINTS[i % TINTS.size]
                Column(Modifier.fillMaxWidth().enter(i, stagger = true).alpha(if (s.active) 1f else .55f).padding(vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.size(44.dp).clip(RoundedCornerShape(12.dp)).background(tintBg), contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.ContentCut, null, Modifier.size(18.dp), tint = tintFg)
                        }
                        Column(Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(s.name, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                                if (!s.active) Pill(t("inativo"), Kliq.Ardosia.copy(alpha = .1f), Kliq.Ardosia)
                            }
                            Text(s.description?.takeIf { it.isNotBlank() } ?: t("Sem descrição"), fontSize = 14.sp, color = Kliq.Ardosia, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Text(brl(s.priceCents), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = Kliq.Floresta)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        // Duração como barra proporcional
                        Column(Modifier.width(110.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Icon(Icons.Filled.Schedule, null, Modifier.size(12.dp), tint = Kliq.Ardosia)
                                Text(duration(s.durationMin), fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
                            }
                            Box(Modifier.fillMaxWidth().height(8.dp).clip(CircleShape).background(Kliq.Broto)) {
                                Box(Modifier.fillMaxWidth(maxOf(.08f, s.durationMin.toFloat() / maxDuration)).height(8.dp).clip(CircleShape).background(Kliq.Folha))
                            }
                        }
                        Box(Modifier.weight(1f)) {
                            if (who.isNotEmpty()) {
                                Row {
                                    who.take(4).forEachIndexed { k, p ->
                                        Box(Modifier.offset(x = (-8 * k).dp).clip(CircleShape).border(2.dp, Color.White, CircleShape)) { Avatar(p.name, 30.dp) }
                                    }
                                }
                            } else Text(t("Sem profissional"), fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Kliq.Red700)
                        }
                        IconCircle(Icons.Filled.Edit, t("Editar {name}", "name" to s.name), { editing = Editing.Svc(s) }, size = 36.dp)
                        IconCircle(Icons.Filled.Delete, t("Remover {name}", "name" to s.name), { removeService(s) }, size = 36.dp)
                    }
                }
            }
        }

        // Profissionais
        KCard(Modifier.fillMaxWidth().enter(2)) {
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                SectionTitle(t("Profissionais"), Icons.Filled.Groups)
                Muted(t("{n} de {total}", "n" to pros.size, "total" to maxPros))
            }
            pros.forEachIndexed { i, p ->
                if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                val shift = p.shifts.firstOrNull { it.weekday == today }
                Row(
                    Modifier.fillMaxWidth().enter(i, stagger = true).alpha(if (p.active) 1f else .55f).padding(vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Avatar(p.name, 44.dp)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(p.name, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (!p.bookable) Pill(t("Fora do agendamento"), Kliq.Red50, Kliq.Red700)
                            if (!p.hasAccess) Pill(t("Sem acesso"), Kliq.Amber100, Kliq.Amber900)
                            Text(t("{n} serviço(s)", "n" to p.serviceIds.size) + (p.phone?.let { " · $it" } ?: ""), fontSize = 14.sp, color = Kliq.Ardosia, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        if (p.id in offToday) Pill(t("De folga hoje"), Kliq.TileLime, Kliq.Noite)
                        else Pill(
                            if (shift != null) "${t("Hoje")} ${shift.start.replace(":00", "h")}–${shift.end.replace(":00", "h")}" else t("Folga hoje"),
                            if (shift != null) Kliq.Broto else Kliq.Ardosia.copy(alpha = .1f),
                            if (shift != null) Kliq.Floresta else Kliq.Ardosia,
                        )
                    }
                    IconCircle(Icons.Filled.Edit, t("Editar {name}", "name" to p.name), { editing = Editing.Pro(p) }, size = 36.dp)
                    IconCircle(Icons.Filled.Delete, t("Remover {name}", "name" to p.name), { removePro(p) }, size = 36.dp)
                }
            }
            if (pros.size >= maxPros) {
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 10.dp).heightIn(min = 48.dp).clip(RoundedCornerShape(12.dp))
                        .border(1.5.dp, Color(0xFFB9CBB3), RoundedCornerShape(12.dp)).clickable { limitOpen = true },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(Icons.Filled.PersonAdd, null, Modifier.size(16.dp), tint = Kliq.Floresta)
                    Text(t("Aumentar minha equipe"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Floresta)
                }
            }
            for (k in 0 until maxOf(0, maxPros - pros.size)) {
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 10.dp).heightIn(min = 48.dp).clip(RoundedCornerShape(12.dp))
                        .border(1.5.dp, Color(0xFFB9CBB3), RoundedCornerShape(12.dp)).clickable { editing = Editing.Pro(null) },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(Icons.Filled.Add, null, Modifier.size(16.dp), tint = Kliq.Floresta)
                    Text(t("Vaga {n} de {total}", "n" to pros.size + k + 1, "total" to maxPros), fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
                }
            }
        }

        if (pros.isNotEmpty()) TimeOffCard(pros, timeOff, { reload++ }, confirm, Modifier.enter(3))
        if (pros.isNotEmpty() && list.isNotEmpty()) {
            WhoDoesWhat(list, pros, ::toggle, Modifier.enter(4))
            WeekSchedule(pros, today, Modifier.enter(4))
        }
    }

    ConfirmHost(confirm)
    KModal(
        limitOpen,
        t("Sua equipe está completa"),
        onClose = { limitOpen = false },
        footer = {
            PrimaryButton(t("Aumentar time"), { limitOpen = false; onNavigate(Section.VAGAS) }, Modifier.fillMaxWidth(), spread = true)
            SecondaryButton(t("Cancelar"), { limitOpen = false }, Modifier.fillMaxWidth(), minHeight = 48.dp)
        },
    ) {
        Column(
            Modifier.fillMaxWidth().padding(vertical = 48.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Box(Modifier.size(56.dp).clip(RoundedCornerShape(16.dp)).background(Kliq.Broto), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.Groups, null, Modifier.size(26.dp), tint = Kliq.Floresta)
            }
            Text(t("Você atingiu o limite de {n} profissionais.", "n" to maxPros), fontSize = 18.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            Muted(
                t("Para adicionar mais alguém, compre mais espaço na equipe: cada profissional a mais custa {price} por mês, ou 12% a menos pagando o ano.", "price" to brl(EXTRA_PROFESSIONAL_CENTS)),
                size = 15.sp, align = TextAlign.Center,
            )
        }
    }
    val ed = editing
    KModal(
        ed != null,
        when (ed) {
            is Editing.Svc -> if (ed.item != null) t("Editar serviço") else t("Novo serviço")
            is Editing.Pro -> if (ed.item != null) t("Editar profissional") else t("Novo profissional")
            null -> ""
        },
        { editing = null },
    ) {
        val done: () -> Unit = { editing = null; reload++ }
        when (ed) {
            is Editing.Svc -> ServiceForm(ed.item, done)
            is Editing.Pro -> ProfessionalForm(ed.item, list ?: emptyList(), done)
            null -> Unit
        }
    }
}

/** Folgas avulsas: um dia específico em que o profissional não atende (sem recorrência) */
@Composable
private fun TimeOffCard(pros: List<Professional>, list: List<TimeOff>, onChange: () -> Unit, confirm: ConfirmState, modifier: Modifier) {
    val today = todayLocal()
    var proId by remember { mutableStateOf(pros.first().id) }
    var date by remember { mutableStateOf(addDays(today, 1)) }
    var reason by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<Pair<Tone, String>?>(null) }
    val scope = rememberCoroutineScope()

    // se o profissional escolhido for removido, volta para o primeiro
    val selected = if (pros.any { it.id == proId }) proId else pros.first().id
    val pro = pros.firstOrNull { it.id == selected }
    val worksThatDay = pro == null || date.isEmpty() || pro.shifts.any { it.weekday == weekdayOf(date) }

    fun add() {
        busy = true
        msg = null
        scope.launch {
            try {
                Api.call<JsonObject>("/professionals/time-off", "POST", buildJsonObject {
                    put("professionalId", selected)
                    put("date", date)
                    if (reason.isNotBlank()) put("reason", reason.trim())
                })
                msg = Tone.Success to t("Folga marcada para {date}. {name} não aparece na agenda nesse dia.", "date" to longDate(date).lowercase(I18n.locale), "name" to pro?.name?.split(" ")?.first())
                reason = ""
                onChange()
            } catch (e: Exception) {
                msg = Tone.Error to e.userMessage(t("Não foi possível marcar a folga."))
            } finally {
                busy = false
            }
        }
    }

    fun remove(off: TimeOff) = scope.launch {
        val ok = confirm.ask(
            t("Desmarcar folga?"),
            tr("{name} volta a aparecer na agenda em {date}, conforme a escala.", "name" to Bold(off.professionalName), "date" to longDate(off.date).lowercase(I18n.locale)),
            t("Desmarcar folga"),
            danger = false,
        )
        if (!ok) return@launch
        runCatching { Api.call("/professionals/time-off/${off.id}", "DELETE") }
        onChange()
    }

    KCard(modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                SectionTitle(t("Folgas avulsas"), Icons.Filled.EventBusy)
                Muted(t("Um dia específico em que o profissional não vai atender. Não se repete: a escala da semana continua igual."))
            }
            SelectField(pros, pro, { proId = it.id }, { it.name }, Modifier.fillMaxWidth(), t("Profissional"))
            DateField(date, { date = it }, Modifier.fillMaxWidth(), t("Dia da folga"), min = today)
            KField(reason, { if (it.length <= 80) reason = it }, label = t("Motivo"), labelSuffix = t("(opcional, só você vê)"), placeholder = t("Ex.: consulta médica, curso, viagem"))
            if (!worksThatDay) Muted(t("{name} já não trabalha neste dia da semana pela escala.", "name" to pro?.name?.split(" ")?.first()))
            msg?.let { AlertBox(it.second, it.first) }
            PrimaryButton(if (busy) t("Marcando…") else t("Marcar folga"), ::add, icon = Icons.Filled.EventBusy, busy = busy, enabled = date.isNotEmpty())

            Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(t("Próximas folgas"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Ardosia)
                Text("${list.size}", fontSize = 14.sp, color = Kliq.Ardosia)
            }
            if (list.isEmpty()) {
                Box(
                    Modifier.fillMaxWidth().heightIn(min = 120.dp).clip(RoundedCornerShape(16.dp)).border(1.5.dp, Kliq.BordaForte, RoundedCornerShape(16.dp)).padding(16.dp),
                    contentAlignment = Alignment.Center,
                ) { Muted(t("Nenhuma folga marcada. Toda a equipe segue a escala da semana."), align = TextAlign.Center) }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    list.forEachIndexed { i, off ->
                        val d = dayParts(off.date)
                        Row(
                            Modifier.fillMaxWidth().enter(i, stagger = true).clip(RoundedCornerShape(16.dp)).background(Kliq.Nevoa).padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Column(
                                Modifier.size(48.dp).clip(RoundedCornerShape(12.dp)).background(if (off.date == today) Kliq.Noite else Color.White),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center,
                            ) {
                                val c = if (off.date == today) Kliq.Lima else Kliq.Noite
                                Text(d.num, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = c, lineHeight = 18.sp)
                                Text(d.month.uppercase(I18n.locale), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = c, lineHeight = 10.sp)
                            }
                            Avatar(off.professionalName, 32.dp)
                            Column(Modifier.weight(1f)) {
                                Text(off.professionalName, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text((if (off.date == today) t("Hoje") else longDate(off.date)) + (off.reason?.let { " · $it" } ?: ""), fontSize = 12.sp, color = Kliq.Ardosia, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            IconCircle(Icons.Filled.Close, t("Desmarcar folga de {name} em {date}", "name" to off.professionalName, "date" to off.date), { remove(off) }, size = 36.dp)
                        }
                    }
                }
            }
        }
    }
}

/** "Quem faz o quê" no celular: um bloco por serviço com os profissionais em botões */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun WhoDoesWhat(services: List<Service>, pros: List<Professional>, onToggle: (Professional, String) -> Unit, modifier: Modifier) {
    KCard(modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 16.dp)) {
            SectionTitle(t("Quem faz o quê"))
            Muted(t("Toque no nome do profissional para ligar ou desligar o serviço."))
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            services.forEach { s ->
                val count = pros.count { s.id in it.serviceIds }
                Column(
                    Modifier.fillMaxWidth().alpha(if (s.active) 1f else .55f).clip(RoundedCornerShape(16.dp)).background(Kliq.Nevoa).padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(s.name, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                        Text(
                            if (count > 0) t("{n} de {total}", "n" to count, "total" to pros.size) else t("ninguém faz"),
                            fontSize = 12.sp, color = if (count > 0) Kliq.Ardosia else Kliq.Red700, fontWeight = if (count > 0) FontWeight.Normal else FontWeight.SemiBold,
                        )
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        pros.forEach { p ->
                            val on = s.id in p.serviceIds
                            Row(
                                Modifier.heightIn(min = 40.dp).clip(CircleShape)
                                    .background(if (on) Kliq.Floresta else Color.White)
                                    .border(1.5.dp, if (on) Kliq.Floresta else Kliq.BordaForte, CircleShape)
                                    .clickable { onToggle(p, s.id) }
                                    .padding(start = 6.dp, end = 12.dp, top = 4.dp, bottom = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Box(
                                    Modifier.size(24.dp).clip(CircleShape).background(if (on) Kliq.Lima else Color.Transparent)
                                        .then(if (on) Modifier else Modifier.border(1.5.dp, Kliq.BordaForte, CircleShape)),
                                    contentAlignment = Alignment.Center,
                                ) { Icon(if (on) Icons.Filled.Check else Icons.Filled.Add, null, Modifier.size(13.dp), tint = if (on) Kliq.Noite else Kliq.Ardosia) }
                                Text(p.name.split(" ").first(), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (on) Color.White else Kliq.Ardosia)
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Escala da semana: um cartão por profissional com os 7 dias numa grade compacta */
@Composable
private fun WeekSchedule(pros: List<Professional>, today: Int, modifier: Modifier) {
    val short = { time: String -> time.replace(":00", "h") }
    KCard(modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 16.dp)) {
            SectionTitle(t("Escala da semana"))
            Muted(t("Horário de cada profissional por dia. Para mudar, edite o profissional."))
        }
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            pros.forEach { p ->
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Avatar(p.name, 26.dp)
                        Text(p.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        WEEK_ORDER.forEach { wd ->
                            val s = p.shifts.firstOrNull { it.weekday == wd }
                            val bg = if (s != null) (if (wd == today) Kliq.Floresta else Kliq.Broto) else Kliq.Nevoa
                            val fg = if (s != null) (if (wd == today) Color.White else Kliq.Floresta) else Kliq.SalviaClara
                            Column(
                                Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).background(bg).padding(vertical = 6.dp, horizontal = 2.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(2.dp),
                            ) {
                                Text(weekdayShort(wd), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = if (s != null) fg else Kliq.Salvia)
                                if (s != null) {
                                    Text(short(s.start), fontSize = 10.sp, color = fg, lineHeight = 12.sp)
                                    Text(short(s.end), fontSize = 10.sp, color = fg, lineHeight = 12.sp)
                                } else Text(t("folga"), fontSize = 10.sp, color = fg, modifier = Modifier.padding(vertical = 3.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

/* ======================= Formulários ======================= */

private val DURATIONS = listOf(15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240)

@Composable
fun ServiceForm(service: Service?, onSaved: () -> Unit) {
    var name by remember { mutableStateOf(service?.name ?: "") }
    var description by remember { mutableStateOf(service?.description ?: "") }
    var durationMin by remember { mutableIntStateOf(service?.durationMin ?: 30) }
    var price by remember { mutableStateOf(service?.let { centsToInput(it.priceCents) } ?: "") }
    var active by remember { mutableStateOf(service?.active ?: true) }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        val cents = parsePriceCents(price) ?: run { error = t("Informe um preço válido."); return }
        busy = true
        error = ""
        scope.launch {
            try {
                val body = buildJsonObject {
                    put("name", name.trim())
                    if (description.isNotBlank()) put("description", description.trim())
                    put("durationMin", durationMin)
                    put("priceCents", cents)
                    put("active", active)
                }
                Api.call<JsonObject>(if (service != null) "/services/${service.id}" else "/services", if (service != null) "PUT" else "POST", body)
                onSaved()
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível salvar."))
            } finally {
                busy = false
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        KField(name, { if (it.length <= 80) name = it }, label = t("Nome"), placeholder = t("Ex.: Corte masculino"))
        KField(description, { if (it.length <= 240) description = it }, label = t("Descrição"), labelSuffix = t("(opcional)"))
        SelectField((DURATIONS + durationMin).distinct().sorted(), durationMin, { durationMin = it }, ::duration, Modifier.fillMaxWidth(), t("Duração"))
        KField(price, { price = it.filter { c -> c.isDigit() || c == ',' || c == '.' } }, label = t("Preço (R$)"), placeholder = "45,00", keyboardType = KeyboardType.Decimal)
        KCheckbox(active, { active = it }, t("Disponível para agendamento online"))
        if (error.isNotEmpty()) AlertBox(error)
        PrimaryButton(if (busy) t("Salvando…") else t("Salvar serviço"), ::submit, Modifier.align(Alignment.End), icon = Icons.Filled.Check, busy = busy, enabled = name.trim().length >= 2 && price.isNotEmpty())
    }
}

private data class DayRow(val on: Boolean, val start: String, val end: String)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfessionalForm(pro: Professional?, services: List<Service>, onSaved: () -> Unit) {
    var name by remember { mutableStateOf(pro?.name ?: "") }
    var phone by remember { mutableStateOf(pro?.phone ?: "") }
    var email by remember { mutableStateOf(pro?.email ?: "") }
    var password by remember { mutableStateOf("") }
    var active by remember { mutableStateOf(pro?.active ?: true) }
    var serviceIds by remember { mutableStateOf(pro?.serviceIds ?: emptyList()) }
    val week = remember {
        mutableStateMapOf<Int, DayRow>().apply {
            WEEK_ORDER.forEach { wd ->
                val s = pro?.shifts?.firstOrNull { it.weekday == wd }
                put(wd, if (s != null) DayRow(true, s.start, s.end) else DayRow(pro == null && wd in 1..5, "09:00", "18:00"))
            }
        }
    }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        if (name.trim().length < 2) { error = t("Informe o nome do profissional."); return }
        if (onlyDigits(phone).length < 10) { error = t("Informe um telefone válido com DDD."); return }
        if (!EMAIL_RE.matches(email.trim())) { error = t("Informe um e-mail válido."); return }
        // Ao criar, a senha é obrigatória; ao editar, vazio mantém a atual
        if ((pro == null || password.isNotEmpty()) && password.length < 8) { error = t("A senha de acesso precisa ter pelo menos 8 caracteres."); return }
        val shifts = WEEK_ORDER.filter { week.getValue(it).on }.map { Shift(it, week.getValue(it).start, week.getValue(it).end) }
        if (shifts.any { it.start >= it.end }) { error = t("Em cada dia, o início precisa ser antes do fim."); return }
        busy = true
        error = ""
        scope.launch {
            try {
                val body = proBody(name.trim(), phone.trim(), email.trim(), active, serviceIds, shifts, password)
                Api.call<JsonObject>(if (pro != null) "/professionals/${pro.id}" else "/professionals", if (pro != null) "PUT" else "POST", body)
                onSaved()
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível salvar."))
            } finally {
                busy = false
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        KField(name, { if (it.length <= 80) name = it }, label = t("Nome"))
        KField(phone, { phone = maskPhone(it) }, label = t("Telefone"), placeholder = "(11) 90000-0000", keyboardType = KeyboardType.Phone)
        KField(email, { email = it }, label = t("E-mail"), keyboardType = KeyboardType.Email)

        // Acesso do profissional à plataforma: entra com este e-mail e esta senha
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Kliq.Nevoa).border(1.dp, Kliq.Borda, RoundedCornerShape(16.dp)).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(36.dp).clip(RoundedCornerShape(12.dp)).background(Kliq.Broto), contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Key, null, Modifier.size(16.dp), tint = Kliq.Floresta)
                }
                Column {
                    Text(t("Acesso à plataforma"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(
                        if (pro?.hasAccess == true) t("O profissional entra com o e-mail acima. Preencha só se quiser definir uma senha nova: as sessões abertas dele serão encerradas.")
                        else t("O profissional entra com o e-mail acima e esta senha, e vê só a própria agenda."),
                        fontSize = 12.sp, color = Kliq.Ardosia,
                    )
                }
            }
            KField(
                password, { if (it.length <= 100) password = it },
                label = if (pro?.hasAccess == true) t("Nova senha (opcional)") else t("Senha de acesso"),
                password = true,
                placeholder = if (pro?.hasAccess == true) t("Deixe em branco para manter") else t("Mínimo de 8 caracteres"),
            )
        }

        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(t("Serviços que executa"), fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
            if (services.isNotEmpty()) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    services.forEach { s ->
                        val on = s.id in serviceIds
                        ToggleChip(s.name, on, { serviceIds = if (on) serviceIds - s.id else serviceIds + s.id })
                    }
                }
            } else Text(t("Nenhum serviço cadastrado ainda."), fontSize = 14.sp, color = Kliq.Salvia)
        }

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(t("Escala semanal"), fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
            WEEK_ORDER.forEach { wd ->
                val d = week.getValue(wd)
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Kliq.Borda, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    KCheckbox(d.on, { week[wd] = d.copy(on = it) }, weekdayShort(wd), modifier = Modifier.width(76.dp), bold = true)
                    if (d.on) {
                        TimeSelect(d.start, { week[wd] = d.copy(start = it) }, Modifier.weight(1f))
                        Text(t("até"), fontSize = 14.sp, color = Kliq.Ardosia)
                        TimeSelect(d.end, { week[wd] = d.copy(end = it) }, Modifier.weight(1f))
                    } else {
                        Text(t("Folga"), fontSize = 14.sp, color = Kliq.Salvia)
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }

        KCheckbox(active, { active = it }, t("Ativo (aparece para os clientes)"))
        if (error.isNotEmpty()) AlertBox(error)
        PrimaryButton(if (busy) t("Salvando…") else t("Salvar profissional"), ::submit, Modifier.align(Alignment.End), icon = Icons.Filled.Check, busy = busy)
    }
}
