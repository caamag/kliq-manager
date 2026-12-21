package com.kliq.manager.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Mail
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Place
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.BuildConfig
import com.kliq.manager.data.Api
import com.kliq.manager.data.Establishment
import com.kliq.manager.data.Session
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.maskPhone
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Avatar
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.KField
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.ReadOnlyNote
import com.kliq.manager.ui.components.SecondaryButton
import com.kliq.manager.ui.components.SectionTitle
import com.kliq.manager.ui.components.Tone
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.components.kliqBackground
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.net.URLEncoder

/**
 * Estabelecimento: dados da conta + link de agendamento e QR code numa tela só.
 * O profissional vê tudo, mas só consegue copiar/compartilhar o link e gerar o cartaz.
 */
@Composable
fun SettingsScreen() {
    val est = Session.establishment ?: return
    val isAdmin = Session.isAdmin
    var name by remember { mutableStateOf(est.name) }
    var slug by remember { mutableStateOf(est.slug) }
    var phone by remember { mutableStateOf(est.phone ?: "") }
    var address by remember { mutableStateOf(est.address ?: "") }
    var msg by remember { mutableStateOf<Pair<Tone, String>?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    I18n.lang

    fun submit() {
        busy = true
        msg = null
        scope.launch {
            try {
                Session.establishment = Api.send<Establishment, kotlinx.serialization.json.JsonObject>("/establishment", "PATCH", buildJsonObject {
                    put("name", name.trim())
                    put("slug", slug)
                    put("phone", phone.trim())
                    put("address", address.trim())
                })
                msg = Tone.Success to t("Dados salvos.")
            } catch (e: Exception) {
                msg = Tone.Error to e.userMessage(t("Não foi possível salvar."))
            } finally {
                busy = false
            }
        }
    }

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = t("Conta"),
            title = t("Estabelecimento"),
            description = t("Divulgue o seu link de agendamento e mantenha em dia os dados que o cliente vê."),
            actions = if (isAdmin) ({ PrimaryButton(if (busy) t("Salvando…") else t("Salvar alterações"), ::submit, icon = Icons.Filled.Check, busy = busy) }) else null,
        )
    }
    if (!isAdmin) Box(Modifier.enter(1)) { ReadOnlyNote() }

    // Fora do formulário: o profissional também copia e compartilha
    ShareCard(est, Modifier.enter(0, stagger = true))
    QrCard(est, Modifier.enter(1, stagger = true))

    KCard(Modifier.fillMaxWidth().enter(2, stagger = true)) {
        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
            SectionTitle(t("Identidade"))
            KField(name, { if (it.length <= 80) name = it }, label = t("Nome do estabelecimento"), enabled = isAdmin)
            KField(
                slug,
                { v -> if (v.length <= 60) slug = v.lowercase().replace(Regex("[^a-z0-9-]"), "-").replace(Regex("-+"), "-") },
                label = t("Final do link de agendamento"),
                prefix = "${Uri.parse(BuildConfig.WEB_URL).authority}/b/",
                hint = t("Se mudar o link, o QR code e os cartazes já impressos deixam de funcionar."),
                enabled = isAdmin,
            )
        }
    }

    KCard(Modifier.fillMaxWidth().enter(3, stagger = true)) {
        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
            SectionTitle(t("Contato e endereço"))
            KField(phone, { phone = maskPhone(it) }, label = t("Telefone / WhatsApp"), placeholder = "(11) 90000-0000", keyboardType = KeyboardType.Phone, enabled = isAdmin)
            KField(est.email, {}, label = t("E-mail da conta"), enabled = false)
            KField(address, { if (it.length <= 160) address = it }, label = t("Endereço"), placeholder = t("Rua, número — bairro, cidade"), enabled = isAdmin)
        }
    }
    msg?.let { AlertBox(it.second, it.first) }
    if (isAdmin) PrimaryButton(if (busy) t("Salvando…") else t("Salvar alterações"), ::submit, Modifier.fillMaxWidth(), icon = Icons.Filled.Check, busy = busy, spread = true)

    ClientPreview(name, address, phone, est.hours.count { it.isOpen }, Modifier.enter(4))
}

private fun copyText(context: Context, text: String) {
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    cm.setPrimaryClip(ClipData.newPlainText("link", text))
}

private fun open(context: Context, url: String) = runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ShareCard(est: Establishment, modifier: Modifier) {
    val url = publicUrl(est)
    val context = LocalContext.current
    var copied by remember { mutableStateOf(false) }
    LaunchedEffect(copied) { if (copied) { delay(2000); copied = false } }
    val whatsapp = "https://wa.me/?text=${URLEncoder.encode(t("Agende seu horário em {name}: {url}", "name" to est.name, "url" to url), "UTF-8").replace("+", "%20")}"

    KCard(modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                SectionTitle(t("Seu link de agendamento"))
                Muted(t("Envie para os seus clientes: eles escolhem serviço, profissional e horário sozinhos."))
            }
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Kliq.Broto).border(1.dp, Kliq.Borda, RoundedCornerShape(16.dp)).padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(url, Modifier.padding(horizontal = 8.dp, vertical = 4.dp), fontWeight = FontWeight.Medium, color = Kliq.Floresta)
                SecondaryButton(
                    if (copied) t("Copiado") else t("Copiar"),
                    { copyText(context, url); copied = true },
                    icon = if (copied) Icons.Filled.Check else Icons.Filled.ContentCopy,
                    iconTint = if (copied) Kliq.Floresta else Kliq.Noite,
                )
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SecondaryButton(t("Enviar pelo WhatsApp"), { open(context, whatsapp) }, icon = Icons.AutoMirrored.Filled.Send)
                SecondaryButton(t("Abrir página"), { open(context, url) }, icon = Icons.AutoMirrored.Filled.OpenInNew)
            }
        }
    }
}

@Composable
private fun QrCard(est: Establishment, modifier: Modifier) {
    val url = publicUrl(est)
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val qr = remember(url) { qrBitmap(url, 480).asImageBitmap() }

    fun poster() {
        busy = true
        error = ""
        scope.launch {
            try {
                withContext(Dispatchers.Default) { shareQrPoster(context, est.name, url) }
            } catch (_: Exception) {
                error = t("Não foi possível gerar o PDF.")
            } finally {
                busy = false
            }
        }
    }

    Column(
        modifier
            .fillMaxWidth()
            .shadow(24.dp, RoundedCornerShape(20.dp), spotColor = Color(0x8C195609))
            .clip(RoundedCornerShape(20.dp))
            .background(Kliq.Noite)
            .padding(28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(t("QR code"), fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 20.sp, color = Color.White)
            Text(t("O cliente aponta a câmera e cai direto na sua página de agendamento."), fontSize = 14.sp, color = Kliq.SalviaClara, textAlign = TextAlign.Center)
        }
        Box(Modifier.clip(RoundedCornerShape(16.dp)).background(Color.White).padding(16.dp)) {
            Image(qr, t("QR code para {url}", "url" to url), Modifier.size(200.dp), filterQuality = FilterQuality.None)
        }
        PrimaryButton(if (busy) t("Gerando PDF…") else t("Compartilhar cartaz"), ::poster, Modifier.fillMaxWidth(), icon = Icons.Filled.Share, busy = busy, lime = true, spread = true)
        if (error.isNotEmpty()) AlertBox(error)
    }
}

/** Prévia de como o cliente vê a página */
@Composable
private fun ClientPreview(name: String, address: String, phone: String, openDays: Int, modifier: Modifier) {
    KCard(modifier.fillMaxWidth(), padding = 0.dp) {
        Text(
            t("Como o seu cliente vê").uppercase(I18n.locale),
            Modifier.padding(start = 24.dp, top = 20.dp),
            fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.7.sp, color = Kliq.Floresta,
        )
        Column(
            Modifier.padding(16.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).kliqBackground().padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Avatar(name.ifBlank { t("Estabelecimento") }, 48.dp)
                Column {
                    Text(name.ifBlank { t("Nome do estabelecimento") }, fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(t("{n} dias por semana", "n" to openDays), fontSize = 14.sp, color = Kliq.Ardosia)
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PreviewLine(Icons.Filled.Place, address.ifBlank { t("Endereço não informado") })
                PreviewLine(Icons.Filled.Phone, phone.ifBlank { t("Telefone não informado") })
                PreviewLine(Icons.Filled.Mail, t("Comprovante em PDF após agendar"))
            }
            Box(Modifier.fillMaxWidth().heightIn(min = 44.dp).clip(CircleShape).background(Kliq.Floresta), contentAlignment = Alignment.Center) {
                Text(t("Reserve o seu horário"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }
    }
}

@Composable
private fun PreviewLine(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String) =
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(icon, null, Modifier.size(15.dp).padding(top = 2.dp), tint = Kliq.Floresta)
        Text(text, fontSize = 14.sp, color = Kliq.Ardosia)
    }
