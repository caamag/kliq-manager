package com.kliq.manager.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCut
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Person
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Api
import com.kliq.manager.data.Me
import com.kliq.manager.data.Session
import com.kliq.manager.data.TokenResponse
import com.kliq.manager.data.TokenStore
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.EMAIL_RE
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.WEEK_ORDER
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.duration
import com.kliq.manager.i18n.maskPhone
import com.kliq.manager.i18n.onlyDigits
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.weekdayName
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Avatar
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.KField
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.SecondaryButton
import com.kliq.manager.ui.components.SectionTitle
import com.kliq.manager.ui.components.ToggleChip
import com.kliq.manager.ui.components.Tone
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.add

/** Perfil do profissional logado: dados de contato, serviços que executa e senha */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileScreen() {
    val me = Session.me ?: return
    val pro = me.professional ?: return
    var name by remember { mutableStateOf(pro.name) }
    var email by remember { mutableStateOf(pro.email ?: "") }
    var phone by remember { mutableStateOf(pro.phone ?: "") }
    var serviceIds by remember { mutableStateOf(pro.serviceIds) }
    var msg by remember { mutableStateOf<Pair<Tone, String>?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    I18n.lang

    fun submit() {
        if (name.trim().length < 2) { msg = Tone.Error to t("Informe o seu nome."); return }
        if (!EMAIL_RE.matches(email.trim())) { msg = Tone.Error to t("Informe um e-mail válido."); return }
        if (onlyDigits(phone).length < 10) { msg = Tone.Error to t("Informe um telefone válido com DDD."); return }
        busy = true
        msg = null
        scope.launch {
            try {
                Session.me = Api.send<Me, JsonObject>("/me", "PUT", buildJsonObject {
                    put("name", name.trim())
                    put("email", email.trim())
                    put("phone", phone.trim())
                    putJsonArray("serviceIds") { serviceIds.forEach { add(it) } }
                })
                msg = Tone.Success to t("Perfil salvo.")
            } catch (e: Exception) {
                msg = Tone.Error to e.userMessage(t("Não foi possível salvar."))
            } finally {
                busy = false
            }
        }
    }

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = t("Meu perfil"),
            title = pro.name,
            description = t("Seus dados de contato e os serviços que você executa. A escala é definida pelo administrador."),
            actions = { PrimaryButton(if (busy) t("Salvando…") else t("Salvar perfil"), ::submit, icon = Icons.Filled.Check, busy = busy) },
        )
    }

    // Cartão escuro com a escala
    Column(
        Modifier.fillMaxWidth().enter(0, stagger = true).shadow(24.dp, RoundedCornerShape(20.dp), spotColor = Color(0x8C195609))
            .clip(RoundedCornerShape(20.dp)).background(Kliq.Noite).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Avatar(pro.name, 48.dp, dark = true)
            Column {
                Text(pro.name, fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(if (pro.active) t("Recebendo agendamentos") else t("Fora da agenda online"), fontSize = 14.sp, color = Kliq.SalviaClara)
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.BordaEscura))
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(t("Minha escala").uppercase(I18n.locale), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.7.sp, color = Kliq.Lima)
            WEEK_ORDER.forEach { wd ->
                val s = pro.shifts.firstOrNull { it.weekday == wd }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(weekdayName(wd), fontSize = 14.sp, color = Kliq.SalviaClara)
                    Text(if (s != null) "${s.start} – ${s.end}" else t("Folga"), fontSize = 14.sp, fontWeight = if (s != null) FontWeight.SemiBold else FontWeight.Normal, color = if (s != null) Color.White else Kliq.SalviaClara)
                }
            }
        }
    }

    KCard(Modifier.fillMaxWidth().enter(1, stagger = true)) {
        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
            SectionTitle(t("Dados pessoais"), Icons.Filled.Person)
            KField(name, { if (it.length <= 80) name = it }, label = t("Nome"))
            KField(email, { if (it.length <= 120) email = it }, label = t("E-mail (usado para entrar)"), keyboardType = KeyboardType.Email)
            KField(phone, { phone = maskPhone(it) }, label = t("Telefone"), placeholder = "(11) 90000-0000", keyboardType = KeyboardType.Phone)
        }
    }

    KCard(Modifier.fillMaxWidth().enter(2, stagger = true)) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            SectionTitle(t("Serviços que executo"), Icons.Filled.ContentCut)
            if (me.services.isNotEmpty()) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    me.services.forEach { s ->
                        val on = s.id in serviceIds
                        ToggleChip(s.name, on, { serviceIds = if (on) serviceIds - s.id else serviceIds + s.id }, sub = "${duration(s.durationMin)} · ${brl(s.priceCents)}")
                    }
                }
            } else Muted(t("O estabelecimento ainda não tem serviços ativos."))
            Text(t("Os clientes só conseguem agendar com você os serviços marcados aqui."), fontSize = 12.sp, color = Kliq.Salvia)
        }
    }
    msg?.let { AlertBox(it.second, it.first) }
    PrimaryButton(if (busy) t("Salvando…") else t("Salvar perfil"), ::submit, Modifier.fillMaxWidth(), icon = Icons.Filled.Check, busy = busy, spread = true)

    PasswordCard(Modifier.enter(3))
}

@Composable
private fun PasswordCard(modifier: Modifier) {
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var msg by remember { mutableStateOf<Pair<Tone, String>?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        if (next.length < 8) { msg = Tone.Error to t("A nova senha precisa ter pelo menos 8 caracteres."); return }
        busy = true
        msg = null
        scope.launch {
            try {
                val r = Api.send<TokenResponse, JsonObject>("/me/password", "POST", buildJsonObject {
                    put("currentPassword", current)
                    put("newPassword", next)
                })
                // As outras sessões caem; esta continua com o token novo
                TokenStore.set(r.token)
                // O servidor tira os aparelhos ao trocar a senha: registra este de novo
                runCatching { com.kliq.manager.data.Push.register() }
                current = ""
                next = ""
                msg = Tone.Success to t("Senha alterada. Outros aparelhos conectados precisarão entrar de novo.")
            } catch (e: Exception) {
                msg = Tone.Error to e.userMessage(t("Não foi possível alterar a senha."))
            } finally {
                busy = false
            }
        }
    }

    KCard(modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            SectionTitle(t("Trocar senha"), Icons.Filled.Key)
            KField(current, { current = it }, label = t("Senha atual"), password = true)
            KField(next, { if (it.length <= 100) next = it }, label = t("Nova senha"), password = true)
            msg?.let { AlertBox(it.second, it.first) }
            SecondaryButton(if (busy) t("Alterando…") else t("Alterar senha"), ::submit, Modifier.padding(top = 4.dp), icon = Icons.Filled.Key, busy = busy)
        }
    }
}
