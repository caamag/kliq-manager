package com.kliq.manager.ui.screens

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Science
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Billing
import com.kliq.manager.data.EXTRA_PROFESSIONAL_CENTS
import com.kliq.manager.data.INCLUDED_PROFESSIONALS
import com.kliq.manager.data.MAX_SEATS_PER_PURCHASE
import com.kliq.manager.data.SEAT_ANNUAL_CENTS
import com.kliq.manager.data.SeatsCheckoutRequest
import com.kliq.manager.data.seatAnnualSavingsCents
import com.kliq.manager.data.seatChargeCents
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.tr
import com.kliq.manager.ui.admin.Section
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Eyebrow
import com.kliq.manager.ui.components.IconCircle
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.Title
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora

/**
 * Aumentar a equipe (mesma tela do site, /admin/assinatura/equipe): vagas extras acima dos
 * profissionais incluídos no plano. Cada vaga custa R$ 8,99 por mês; pagando 12 meses, 12% de desconto.
 * Cobrança única (Pix ou cartão), renovada à mão. Com [Billing.renewPackId], renova um pacote (mesma quantidade).
 */
@Composable
fun TeamSeatsScreen(onNavigate: (Section) -> Unit, scroll: ScrollState) {
    val billing = Billing.status
    val renewId = Billing.renewPackId
    val renewing = renewId?.let { id -> billing?.seats?.packs?.firstOrNull { it.id == id } }
    var step by remember { mutableStateOf(Step.PLAN) }
    var quantity by remember { mutableIntStateOf(1) }
    var period by remember { mutableStateOf("monthly") }
    var method by remember { mutableStateOf("pix") }
    I18n.lang

    val qty = renewing?.quantity ?: quantity
    val payable = stripeConfigured && billing?.enabled != false
    val limit = Billing.professionalLimit

    LaunchedEffect(Unit) { runCatching { Billing.refresh() } }
    LaunchedEffect(step) { scroll.scrollTo(0) }

    val purchase = Purchase(
        total = seatChargeCents(qty, period),
        recurring = false,
        pixMonthly = false,
        months = if (period == "monthly") 1 else 12,
        submitLabel = t("Pagar {price}", "price" to brl(seatChargeCents(qty, period))),
        activation = t("As vagas são liberadas assim que o pagamento for confirmado."),
        start = { m, pm ->
            Billing.checkoutSeats(
                SeatsCheckoutRequest(period, m, quantity = if (renewing == null) qty else null, packId = renewing?.id, paymentMethodId = pm),
            )
        },
    )

    Column(Modifier.fillMaxWidth().enter(0), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Eyebrow(t("Assinatura"))
        Title(
            when (step) {
                Step.PLAN -> if (renewing != null) t("Renovar vagas extras") else t("Aumente sua equipe")
                Step.PAYMENT -> t("Forma de pagamento")
                Step.DONE -> t("Tudo certo!")
            },
            Modifier.fillMaxWidth(),
        )
        Muted(
            if (step == Step.DONE) t("Suas vagas extras estão liberadas.")
            else t("Cada profissional a mais custa {price} por mês. Pague um mês ou o ano inteiro com 12% de desconto.", "price" to brl(EXTRA_PROFESSIONAL_CENTS)),
            align = TextAlign.Center,
        )
        Steps(step, "Vagas")
    }

    if (!payable) Notice(Icons.Filled.Info, AnnotatedOrText(t("Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.")))
    else if (stripeTestMode && step != Step.DONE) Notice(Icons.Filled.Science, AnnotatedOrText(null, tr("Modo de teste: nenhuma cobrança real é feita. Use o cartão <b>4242 4242 4242 4242</b>, qualquer validade futura e qualquer CVC.")))

    when (step) {
        Step.PLAN -> {
            SeatsSummary(qty, period, limit, renewing != null, Modifier.enter(1))
            KCard(Modifier.fillMaxWidth().enter(2)) {
                Choose(qty, renewing != null, { quantity = it }, period, { period = it }, limit) { step = Step.PAYMENT }
            }
        }
        Step.PAYMENT -> {
            SeatsSummary(qty, period, limit, renewing != null, Modifier.enter(1))
            KCard(Modifier.fillMaxWidth().enter(2)) {
                Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Row(
                        Modifier.clip(RoundedCornerShape(8.dp)).clickable { step = Step.PLAN }.padding(4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, null, Modifier.size(16.dp), tint = Kliq.Floresta)
                        Text(t("Mudar quantidade ou período"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Floresta)
                    }
                    if (payable) PaymentOptions(purchase, method, { method = it }) { step = Step.DONE }
                    else AlertBox(t("Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde."))
                }
            }
        }
        Step.DONE -> Done(qty, limit, method, renewing != null) {
            Billing.renewPackId = null
            onNavigate(Section.EQUIPE)
        }
    }
}

@Composable
private fun Choose(
    quantity: Int,
    fixed: Boolean,
    onQuantity: (Int) -> Unit,
    period: String,
    onPeriod: (String) -> Unit,
    current: Int,
    onNext: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Kliq.Broto).padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Kliq.Noite), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.Groups, null, Modifier.size(18.dp), tint = Kliq.Lima)
            }
            Muted(tr("Hoje sua equipe comporta até <b>{n} profissionais</b>. Os planos incluem {included}.", "n" to current, "included" to INCLUDED_PROFESSIONALS))
        }

        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(if (fixed) t("Vagas deste pacote") else t("Quantos profissionais a mais?"), fontWeight = FontWeight.SemiBold)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                if (!fixed) IconCircle(Icons.Filled.Remove, t("Menos um"), { onQuantity(quantity - 1) }, enabled = quantity > 1, tint = Kliq.Noite)
                Text("$quantity", Modifier.widthIn(min = 40.dp), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 36.sp, textAlign = TextAlign.Center)
                if (!fixed) IconCircle(Icons.Filled.Add, t("Mais um"), { onQuantity(quantity + 1) }, enabled = quantity < MAX_SEATS_PER_PURCHASE, tint = Kliq.Noite)
                Text(if (quantity == 1) t("profissional") else t("profissionais"), fontSize = 14.sp, color = Kliq.Ardosia)
            }
        }

        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(t("Por quanto tempo?"), fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                listOf("monthly", "annual").forEach { p ->
                    val on = period == p
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(if (on) Kliq.Broto else Color.White)
                            .border(2.dp, if (on) Kliq.Floresta else Kliq.Borda, RoundedCornerShape(16.dp))
                            .clickable(role = Role.RadioButton) { onPeriod(p) }.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(if (p == "monthly") t("1 mês") else t("1 ano"), fontWeight = FontWeight.SemiBold, maxLines = 1)
                        if (p == "annual") Text(
                            t("12% de desconto"),
                            Modifier.clip(CircleShape).background(Kliq.Lima).padding(horizontal = 8.dp, vertical = 2.dp),
                            fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Noite, maxLines = 1,
                        )
                        Text(
                            if (p == "monthly") t("{price} por profissional", "price" to brl(EXTRA_PROFESSIONAL_CENTS))
                            else t("{price} por profissional no ano", "price" to brl(SEAT_ANNUAL_CENTS)),
                            fontSize = 14.sp, color = Kliq.Ardosia,
                        )
                    }
                }
            }
            Muted(t("Pagamento único, sem renovação automática. Antes de vencer, é só renovar na tela de Assinatura."))
        }

        PrimaryButton(t("Continuar para o pagamento"), onNext, Modifier.fillMaxWidth(), spread = true)
    }
}

@Composable
private fun SeatsSummary(quantity: Int, period: String, current: Int, renewing: Boolean, modifier: Modifier) {
    val total = seatChargeCents(quantity, period)
    Column(
        modifier.fillMaxWidth().shadow(24.dp, RoundedCornerShape(20.dp), spotColor = Color(0x8C195609)).clip(RoundedCornerShape(20.dp)).background(Kliq.Noite).padding(24.dp)
            .semantics { contentDescription = t("Resumo") },
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        Text(t("Resumo").uppercase(I18n.locale), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.7.sp, color = Kliq.Lima)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(if (quantity == 1) t("1 profissional extra") else t("{n} profissionais extras", "n" to quantity), fontSize = 20.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            Text((if (period == "annual") t("12 meses") else t("1 mês")) + " · " + t("pagamento único"), fontSize = 14.sp, color = Kliq.SalviaClara)
        }
        Column {
            Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.BordaEscura))
            Column(Modifier.padding(vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DetailRow(t("Valor por profissional"), brl(if (period == "annual") SEAT_ANNUAL_CENTS else EXTRA_PROFESSIONAL_CENTS), Kliq.SalviaClara, Color.White)
                if (period == "annual") DetailRow(t("Desconto de 12%"), "− " + brl(seatAnnualSavingsCents(quantity)), Kliq.SalviaClara, Kliq.Lima)
                if (!renewing) DetailRow(t("Sua equipe passa a ter"), t("até {n}", "n" to current + quantity), Kliq.SalviaClara, Color.White)
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.BordaEscura))
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            Text(t("Total"), fontWeight = FontWeight.SemiBold, color = Color.White)
            Text(brl(total), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 24.sp, color = Color.White)
        }
    }
}

@Composable
private fun Done(quantity: Int, limit: Int, method: String, renewed: Boolean, onTeam: () -> Unit) {
    val how = t(METHOD_LABEL[method] ?: method)
    KCard(Modifier.fillMaxWidth().enter(1)) {
        Column(Modifier.fillMaxWidth().padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(20.dp)) {
            Box(Modifier.size(64.dp).clip(CircleShape).background(Kliq.Broto), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.CheckCircle, null, Modifier.size(34.dp), tint = Kliq.Floresta)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(if (renewed) t("Vagas renovadas") else t("Equipe aumentada"), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 24.sp, textAlign = TextAlign.Center)
                Muted(
                    (if (quantity == 1) t("1 vaga extra paga com {method}.", "method" to how) else t("{n} vagas extras pagas com {method}.", "n" to quantity, "method" to how)) +
                        " " + t("Agora sua equipe comporta até {n} profissionais.", "n" to limit),
                    align = TextAlign.Center,
                )
            }
            PrimaryButton(t("Adicionar profissional"), onTeam, Modifier.fillMaxWidth(), icon = Icons.Filled.PersonAdd, spread = true)
        }
    }
}
