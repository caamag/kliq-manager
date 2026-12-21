package com.kliq.manager.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.ContextThemeWrapper
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Verified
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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.kliq.manager.BuildConfig
import com.kliq.manager.R
import com.kliq.manager.data.Billing
import com.kliq.manager.data.BillingStatus
import com.kliq.manager.data.CheckoutRequest
import com.kliq.manager.data.CheckoutResult
import com.kliq.manager.data.SeatInfo
import com.kliq.manager.data.EXTRA_PROFESSIONAL_CENTS
import com.kliq.manager.data.FEATURE_LABELS
import com.kliq.manager.data.INCLUDED_PROFESSIONALS
import com.kliq.manager.data.PLANS
import com.kliq.manager.data.PixCharge
import com.kliq.manager.data.Plan
import com.kliq.manager.data.annualSavingsCents
import com.kliq.manager.data.chargeCents
import com.kliq.manager.data.getPlan
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.brlAmount
import com.kliq.manager.i18n.isoDateLong
import com.kliq.manager.i18n.isoTime
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.tr
import com.kliq.manager.ui.admin.Section
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.Eyebrow
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.SecondaryButton
import com.kliq.manager.ui.components.SmallSpinner
import com.kliq.manager.ui.components.Title
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import com.stripe.android.Stripe
import com.stripe.android.createPaymentMethod
import com.stripe.android.payments.paymentlauncher.PaymentLauncher
import com.stripe.android.payments.paymentlauncher.PaymentResult
import com.stripe.android.view.CardMultilineWidget
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

internal enum class Step { PLAN, PAYMENT, DONE }

private val STRIPE_KEY = BuildConfig.STRIPE_KEY
internal val stripeConfigured = STRIPE_KEY.isNotBlank()
internal val stripeTestMode = STRIPE_KEY.startsWith("pk_test_")

/**
 * Uma compra pelas telas de pagamento: a assinatura de um plano ou vagas extras na equipe.
 * [recurring] = cartão vira assinatura mensal; [pixMonthly] = Pix novo a cada mês.
 */
internal class Purchase(
    val total: Int,
    val recurring: Boolean,
    val pixMonthly: Boolean,
    val months: Int,
    val submitLabel: String,
    val activation: String,
    val start: suspend (method: String, paymentMethodId: String?) -> CheckoutResult,
)

internal fun planPurchase(plan: Plan, period: String) = Purchase(
    total = chargeCents(plan, period),
    recurring = period == "monthly",
    pixMonthly = period == "monthly",
    months = if (period == "monthly") 1 else 12,
    submitLabel = t("Assinar {name}", "name" to plan.name),
    activation = t("A assinatura é ativada assim que o pagamento for confirmado."),
    start = { method, pm -> Billing.checkout(CheckoutRequest(plan.id, period, method, pm)) },
)

/**
 * Assinatura: escolha do plano e do pagamento (Pix ou cartão), com a Stripe.
 * O valor é calculado no backend; aqui só se escolhe plano, período e forma de pagamento.
 */
@Composable
fun SubscriptionScreen(onNavigate: (Section) -> Unit, scroll: ScrollState, onSeats: (String?) -> Unit = {}) {
    var step by remember { mutableStateOf(Step.PLAN) }
    var period by remember { mutableStateOf("annual") }
    var plan by remember { mutableStateOf<Plan?>(null) }
    var method by remember { mutableStateOf("pix") }
    val billing = Billing.status
    I18n.lang
    // Pagamentos precisam da chave publicável no app e da secreta no servidor
    val payable = stripeConfigured && billing?.enabled != false

    LaunchedEffect(Unit) { runCatching { Billing.refresh() } }
    LaunchedEffect(step) { scroll.scrollTo(0) }

    Column(Modifier.fillMaxWidth().enter(0), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Eyebrow(t("Assinatura"))
        Title(
            when (step) { Step.PLAN -> t("Escolha o seu plano"); Step.PAYMENT -> t("Forma de pagamento"); Step.DONE -> t("Tudo certo!") },
            Modifier.fillMaxWidth(),
        )
        Muted(
            when (step) {
                Step.PLAN -> t("Comece com o essencial ou leve o Kliq completo. Você pode mudar de plano quando quiser.")
                Step.PAYMENT -> t("Pague com Pix à vista ou cartão de crédito.")
                Step.DONE -> t("Sua assinatura está ativa.")
            },
            align = TextAlign.Center,
        )
        Steps(step, "Plano")
    }

    if (!payable) Notice(Icons.Filled.Info, AnnotatedOrText(t("Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.")))
    else if (stripeTestMode && step != Step.DONE) Notice(Icons.Filled.Science, AnnotatedOrText(null, tr("Modo de teste: nenhuma cobrança real é feita. Use o cartão <b>4242 4242 4242 4242</b>, qualquer validade futura e qualquer CVC.")))

    when (step) {
        Step.PLAN -> {
            if (billing != null) CurrentPlan(billing)
            billing?.seats?.let { TeamSeatsCard(it, onSeats) }
            PlanPicker(period, { period = it }) { plan = it; step = Step.PAYMENT }
        }
        Step.PAYMENT -> plan?.let { p ->
            Summary(p, period, Modifier.enter(1))
            KCard(Modifier.fillMaxWidth().enter(2)) {
                Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Row(
                        Modifier.clip(RoundedCornerShape(8.dp)).clickable { step = Step.PLAN }.padding(4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, null, Modifier.size(16.dp), tint = Kliq.Floresta)
                        Text(t("Trocar de plano"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Floresta)
                    }
                    if (payable) PaymentOptions(planPurchase(p, period), method, { method = it }) { step = Step.DONE }
                    else AlertBox(t("Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde."))
                }
            }
        }
        Step.DONE -> plan?.let { Done(it, period, method) { onNavigate(Section.AGENDA) } }
    }
}

internal data class AnnotatedOrText(val text: String?, val annotated: androidx.compose.ui.text.AnnotatedString? = null)

@Composable
internal fun Notice(icon: androidx.compose.ui.graphics.vector.ImageVector, content: AnnotatedOrText) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Kliq.Amber50).padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(icon, null, Modifier.size(16.dp).offset(y = 2.dp), tint = Kliq.Amber900)
        if (content.annotated != null) Text(content.annotated, fontSize = 14.sp, color = Kliq.Amber900)
        else Text(content.text ?: "", fontSize = 14.sp, color = Kliq.Amber900)
    }
}

@Composable
internal fun Steps(step: Step, first: String) {
    val items = listOf(first, "Pagamento", "Confirmação")
    val current = step.ordinal
    Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        items.forEachIndexed { i, label ->
            Box(
                Modifier.size(28.dp).clip(CircleShape).background(if (i < current) Kliq.Floresta else if (i == current) Kliq.Noite else Kliq.Broto),
                contentAlignment = Alignment.Center,
            ) {
                if (i < current) Icon(Icons.Filled.Check, null, Modifier.size(14.dp), tint = Color.White)
                else Text("${i + 1}", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (i == current) Kliq.Lima else Kliq.Ardosia)
            }
            Text(t(label), fontSize = 12.sp, fontWeight = if (i == current) FontWeight.SemiBold else FontWeight.Normal, color = if (i == current) Kliq.Noite else Kliq.Ardosia)
            if (i < items.size - 1) Box(Modifier.width(16.dp).height(1.dp).background(Kliq.BordaForte))
        }
    }
}

/* ---------- 1. Plano ---------- */

@Composable
private fun PlanPicker(period: String, onPeriod: (String) -> Unit, onChoose: (Plan) -> Unit) {
    Column(Modifier.fillMaxWidth().enter(1), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(32.dp)) {
        Row(
            Modifier.shadow(6.dp, CircleShape, spotColor = Color(0x22031C04)).clip(CircleShape).background(Color.White).border(1.dp, Kliq.Borda, CircleShape).padding(4.dp),
        ) {
            listOf("monthly", "annual").forEach { p ->
                val on = period == p
                Row(
                    Modifier.heightIn(min = 40.dp).clip(CircleShape).background(if (on) Kliq.Noite else Color.Transparent).clickable { onPeriod(p) }.padding(horizontal = 20.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(if (p == "monthly") t("Mensal") else t("Anual"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (on) Color.White else Kliq.Ardosia)
                    if (p == "annual") Text(
                        t("economize até 12%"),
                        Modifier.clip(CircleShape).background(if (on) Kliq.Lima else Kliq.Broto).padding(horizontal = 8.dp, vertical = 2.dp),
                        fontSize = 11.sp, color = if (on) Kliq.Noite else Kliq.Floresta,
                    )
                }
            }
        }
        PLANS.forEachIndexed { i, plan -> PlanCard(plan, period, Modifier.enter(i, stagger = true)) { onChoose(plan) } }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Filled.Groups, null, Modifier.size(16.dp).offset(y = 2.dp), tint = Kliq.Floresta)
            Muted(t("Os dois planos incluem até {n} profissionais. Cada profissional a mais custa {price} por mês.", "n" to INCLUDED_PROFESSIONALS, "price" to brl(EXTRA_PROFESSIONAL_CENTS)))
        }
    }
}

@Composable
private fun PlanCard(plan: Plan, period: String, modifier: Modifier, onChoose: () -> Unit) {
    val dark = plan.popular
    val monthly = if (period == "monthly") plan.monthlyCents else plan.annualMonthlyCents
    val shape = RoundedCornerShape(24.dp)
    val fg = if (dark) Color.White else Kliq.Noite
    val soft = if (dark) Kliq.SalviaClara else Kliq.Ardosia
    Box(modifier.fillMaxWidth()) {
        Column(
            Modifier.fillMaxWidth()
                .shadow(if (dark) 32.dp else 8.dp, shape, spotColor = if (dark) Color(0xB3195609) else Color(0x22031C04))
                .clip(shape)
                .background(if (dark) Kliq.Noite else Color.White)
                .border(1.dp, if (dark) Kliq.Noite else Kliq.Borda, shape),
        ) {
            Column(Modifier.fillMaxWidth().padding(start = 24.dp, end = 24.dp, top = 36.dp, bottom = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Text(plan.name, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, color = fg)
                // Ilustração: bolhas da marca em volta do ícone do plano
                Box(Modifier.size(160.dp, 112.dp), contentAlignment = Alignment.Center) {
                    Box(Modifier.size(112.dp).clip(CircleShape).background(if (dark) Kliq.Floresta.copy(alpha = .6f) else Kliq.TileGreen))
                    Box(Modifier.size(72.dp).clip(CircleShape).background(if (dark) Kliq.Musgo else Color.White))
                    Box(Modifier.align(Alignment.TopEnd).offset((-12).dp, 8.dp).size(16.dp).clip(CircleShape).background(Kliq.Lima.copy(alpha = if (dark) .8f else .7f)))
                    Box(Modifier.align(Alignment.BottomStart).offset(16.dp, (-12).dp).size(10.dp).clip(CircleShape).background(if (dark) Color.White.copy(alpha = .3f) else Kliq.Folha.copy(alpha = .5f)))
                    Icon(if (plan.id == "pro") Icons.Filled.BarChart else Icons.Filled.CalendarMonth, null, Modifier.size(34.dp), tint = if (dark) Kliq.Lima else Kliq.Floresta)
                    if (plan.id == "pro") Icon(Icons.Filled.AutoAwesome, null, Modifier.align(Alignment.TopEnd).offset((-32).dp, 24.dp).size(16.dp), tint = Kliq.Lima)
                }
                Text(t(plan.tagline), fontSize = 14.sp, color = soft, textAlign = TextAlign.Center)
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(if (period == "annual") t("Por mês, no plano anual") else t("Por mês"), fontSize = 12.sp, color = soft)
                    Row(verticalAlignment = Alignment.Top) {
                        Text("R$", Modifier.padding(top = 8.dp, end = 4.dp), fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = fg)
                        Text(brlAmount(monthly), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 40.sp, letterSpacing = (-1.2).sp, color = fg)
                    }
                    Text(
                        if (period == "annual") t("{total} por ano · economize {savings}", "total" to brl(chargeCents(plan, "annual")), "savings" to brl(annualSavingsCents(plan)))
                        else t("ou {price}/mês no anual", "price" to brl(plan.annualMonthlyCents)),
                        fontSize = 12.sp, color = if (dark) Kliq.Lima else Kliq.Floresta,
                    )
                }
            }
            // Faixa com os limites
            Column(Modifier.fillMaxWidth().background(if (dark) Color.White.copy(alpha = .06f) else Kliq.Broto).padding(horizontal = 24.dp, vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DetailRow(t("Profissionais incluídos"), t("até {n}", "n" to INCLUDED_PROFESSIONALS), fg, fg)
                DetailRow(t("Profissional extra"), "+ " + t("{price}/mês", "price" to brl(EXTRA_PROFESSIONAL_CENTS)), fg, soft)
                DetailRow(t("Cobrança"), if (period == "annual") t("anual") else t("mensal"), fg, soft)
            }
            Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                FEATURE_LABELS.forEach { (feature, label) ->
                    val included = feature in plan.features
                    val c = if (included) fg else if (dark) Color.White.copy(alpha = .35f) else Kliq.Salvia
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(if (included) Icons.Filled.Check else Icons.Filled.Close, if (included) t("(incluído)") else t("(não incluído)"), Modifier.size(16.dp),
                            tint = if (included) (if (dark) Kliq.Lima else Kliq.Floresta) else c)
                        Text(t(label), fontSize = 14.sp, fontWeight = if (included) FontWeight.Medium else FontWeight.Normal, color = c,
                            textDecoration = if (included) null else TextDecoration.LineThrough)
                    }
                }
            }
            Box(Modifier.padding(start = 24.dp, end = 24.dp, bottom = 28.dp)) {
                PlanButton(t("Escolher {name}", "name" to plan.name), dark, onChoose)
            }
        }
        if (dark) Text(
            t("Mais popular"),
            Modifier.align(Alignment.TopCenter).clip(RoundedCornerShape(bottomStart = 12.dp, bottomEnd = 12.dp)).background(Kliq.Lima).padding(horizontal = 16.dp, vertical = 4.dp),
            fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Noite,
        )
    }
}

@Composable
internal fun DetailRow(label: String, value: String, labelColor: Color, valueColor: Color) =
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = labelColor)
        Text(value, fontSize = 14.sp, color = valueColor)
    }

/** Botão do cartão de plano: lima no escuro, noite no claro */
@Composable
private fun PlanButton(text: String, dark: Boolean, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(CircleShape).background(if (dark) Kliq.Lima else Kliq.Noite).clickable(onClick = onClick)
            .padding(start = 20.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (dark) Kliq.Noite else Color.White)
        Box(Modifier.size(34.dp).clip(CircleShape).background(if (dark) Kliq.Noite else Kliq.Lima), contentAlignment = Alignment.Center) {
            Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(16.dp), tint = if (dark) Kliq.Lima else Kliq.Noite)
        }
    }
}

/* ---------- Plano atual ---------- */

@Composable
private fun CurrentPlan(billing: BillingStatus) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val planId = billing.plan ?: return
    val expires = billing.expiresAt ?: return
    val plan = getPlan(planId)
    val date = isoDateLong(expires)
    val text = when {
        !billing.active -> t("Venceu em {date}. Escolha um plano para continuar.", "date" to date)
        billing.inGrace -> t("Venceu em {date}. Renove para não perder o acesso.", "date" to date)
        billing.autoRenew -> t("Renova automaticamente em {date}.", "date" to date)
        else -> t("Ativo até {date}.", "date" to date)
    }

    fun toggle(on: Boolean) {
        busy = true
        error = ""
        scope.launch {
            try { Billing.setAutoRenew(on) } catch (e: Exception) { error = e.userMessage(t("Algo deu errado. Tente novamente.")) } finally { busy = false }
        }
    }

    KCard(Modifier.fillMaxWidth().enter(1)) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(if (billing.active) Kliq.Broto else Kliq.Amber50), contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Verified, null, Modifier.size(20.dp), tint = if (billing.active) Kliq.Floresta else Kliq.Amber900)
                }
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(t("Seu plano: {name}", "name" to plan.name), fontWeight = FontWeight.SemiBold)
                        Text(if (billing.period == "annual") t("Anual") else t("Mensal"), fontSize = 14.sp, color = Kliq.Ardosia)
                    }
                    Text(text, fontSize = 14.sp, color = Kliq.Ardosia)
                }
            }
            if (error.isNotEmpty()) AlertBox(error)
            if (billing.active && billing.subscription) {
                SecondaryButton(if (billing.autoRenew) t("Cancelar renovação") else t("Retomar renovação"), { toggle(!billing.autoRenew) }, icon = Icons.Filled.Refresh, busy = busy)
            }
        }
    }
}

/* ---------- Equipe: vagas extras ---------- */

/** Tamanho da equipe, atalho para aumentar e os pacotes de vagas comprados (com renovação) */
@Composable
private fun TeamSeatsCard(seats: SeatInfo, onSeats: (String?) -> Unit) {
    KCard(Modifier.fillMaxWidth().enter(1)) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Kliq.Broto), contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Groups, null, Modifier.size(20.dp), tint = Kliq.Floresta)
                }
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(t("Sua equipe: até {n} profissionais", "n" to seats.limit), fontWeight = FontWeight.SemiBold)
                    Text(
                        if (seats.extra > 0) t("{included} incluídos no plano + {extra} vaga(s) extra(s).", "included" to seats.included, "extra" to seats.extra)
                        else t("{included} incluídos no plano. Cada profissional a mais custa {price} por mês.", "included" to seats.included, "price" to brl(EXTRA_PROFESSIONAL_CENTS)),
                        fontSize = 14.sp, color = Kliq.Ardosia,
                    )
                }
            }
            PrimaryButton(t("Aumentar minha equipe"), { onSeats(null) }, Modifier.fillMaxWidth(), icon = Icons.Filled.PersonAdd, spread = true)
            seats.packs.forEach { p ->
                Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(if (p.quantity == 1) t("1 vaga extra") else t("{n} vagas extras", "n" to p.quantity), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        val date = isoDateLong(p.expiresAt)
                        Text(
                            when {
                                !p.active -> t("Venceu em {date}. Os profissionais além do limite saíram do agendamento.", "date" to date)
                                p.inGrace -> t("Venceu em {date}. Renove para não perder as vagas.", "date" to date)
                                else -> t("Válido até {date}.", "date" to date)
                            },
                            fontSize = 14.sp, color = if (p.active && !p.inGrace) Kliq.Ardosia else Kliq.Red700,
                        )
                    }
                    SecondaryButton(t("Renovar"), { onSeats(p.id) }, icon = Icons.Filled.Refresh)
                }
            }
        }
    }
}

/* ---------- 2. Pagamento ---------- */

private const val POLL_MS = 4000L
internal val METHOD_LABEL = mapOf("pix" to "Pix", "card" to "cartão de crédito", "google_pay" to "Google Pay")

/**
 * Cobra no backend com o cartão (PaymentMethod criado pelo SDK da Stripe) e trata o 3D Secure.
 * Devolve true quando pagou; false quando o banco ainda está processando.
 */
private class CardPayment(private val context: Context, private val launcher: PaymentLauncher) {
    var pendingAuth: CompletableDeferred<PaymentResult>? = null

    suspend fun pay(purchase: Purchase, widget: CardMultilineWidget): Boolean {
        val params = widget.paymentMethodCreateParams ?: throw IllegalStateException(t("Confira os dados do cartão."))
        val pm = Stripe(context, STRIPE_KEY).createPaymentMethod(params)
        val res = purchase.start("card", pm.id)
        if (res.status == "paid") {
            runCatching { Billing.sync(res.id) }
            return true
        }
        if (res.status == "requires_action" && res.clientSecret != null) {
            val wait = CompletableDeferred<PaymentResult>()
            pendingAuth = wait
            // PaymentIntent (pi_…) no anual; SetupIntent (seti_…) quando a assinatura mensal pede autenticação
            if (res.clientSecret.startsWith("seti_")) launcher.handleNextActionForSetupIntent(res.clientSecret)
            else launcher.handleNextActionForPaymentIntent(res.clientSecret)
            val r = wait.await()
            if (r is PaymentResult.Failed) throw IllegalStateException(r.throwable.message ?: t("O pagamento foi recusado. Confira os dados ou use outro cartão."))
            if (r is PaymentResult.Canceled) throw IllegalStateException(t("O pagamento foi recusado. Confira os dados ou use outro cartão."))
        }
        val synced = Billing.sync(res.id)
        return when (synced.status) {
            "paid" -> true
            "pending" -> false
            else -> throw IllegalStateException(t("O pagamento foi recusado. Confira os dados ou use outro cartão."))
        }
    }
}

private fun Throwable.payMessage() = message?.takeIf { it.isNotBlank() } ?: t("Algo deu errado. Tente novamente.")

/** Formas de pagamento (Pix ou cartão) de uma compra */
@Composable
internal fun PaymentOptions(purchase: Purchase, method: String, onMethod: (String) -> Unit, onDone: () -> Unit) {
    val total = purchase.total
    var pending by remember { mutableStateOf(false) }
    if (pending) { PendingNotice(purchase.activation); return }

    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            MethodOption(method == "pix", { onMethod("pix") }, Icons.Filled.QrCode2, t("Pix à vista"),
                if (purchase.pixMonthly) t("{price} por mês", "price" to brl(total)) else t("{price} de uma vez", "price" to brl(total)))
            MethodOption(method == "card", { onMethod("card") }, Icons.Filled.CreditCard, t("Cartão de crédito"),
                if (purchase.recurring) t("Cobrança automática todo mês") else t("{price} de uma vez", "price" to brl(total)))
        }
        if (method == "pix") PixForm(purchase, onDone)
        else CardForm(purchase, onDone) { pending = true }
    }
}

@Composable
private fun PendingNotice(activation: String) {
    Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SmallSpinner(Kliq.Floresta, 28.dp)
        Text(t("Pagamento em processamento"), fontWeight = FontWeight.SemiBold)
        Muted(t("O banco ainda está confirmando.") + " " + activation, align = TextAlign.Center)
    }
}

@Composable
private fun PixForm(purchase: Purchase, onDone: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var charge by remember { mutableStateOf<Pair<String, PixCharge>?>(null) }
    var busy by remember { mutableStateOf(false) }
    var checking by remember { mutableStateOf(false) }
    var copied by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var expired by remember { mutableStateOf(false) }

    fun generate() {
        busy = true
        error = ""
        expired = false
        scope.launch {
            try {
                val res = purchase.start("pix", null)
                val pix = res.pix ?: throw IllegalStateException(t("Não foi possível gerar o Pix. Tente novamente."))
                charge = res.id to pix
            } catch (e: Exception) {
                error = e.userMessage(e.payMessage())
            } finally {
                busy = false
            }
        }
    }

    // Confere de tempos em tempos se o Pix caiu
    val current = charge
    LaunchedEffect(current, expired) {
        if (current == null || expired) return@LaunchedEffect
        while (true) {
            delay(POLL_MS)
            val res = runCatching { Billing.sync(current.first) }.getOrNull() ?: continue
            if (res.status == "paid") { onDone(); break }
            if (res.status == "failed") { expired = true; break }
        }
    }
    LaunchedEffect(copied) { if (copied) { delay(2000); copied = false } }

    fun checkNow() {
        val c = charge ?: return
        checking = true
        note = ""
        scope.launch {
            try {
                val res = Billing.sync(c.first)
                when (res.status) {
                    "paid" -> onDone()
                    "failed" -> expired = true
                    else -> note = t("Ainda não recebemos o pagamento. Pode levar alguns segundos depois de pagar.")
                }
            } catch (e: Exception) {
                note = e.userMessage(e.payMessage())
            } finally {
                checking = false
            }
        }
    }

    if (current == null || expired) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            if (expired) AlertBox(t("Este Pix expirou ou não foi aprovado. Gere um novo código."))
            else Muted(
                t("Ao gerar o Pix, você recebe um QR code e um código copia e cola.") + " " + purchase.activation +
                    if (purchase.pixMonthly) " " + t("No plano mensal, um novo Pix é gerado a cada mês.") else "",
            )
            if (error.isNotEmpty()) AlertBox(error)
            PrimaryButton(if (busy) t("Gerando Pix…") else t("Gerar Pix de {price}", "price" to brl(purchase.total)), ::generate, Modifier.fillMaxWidth(), icon = Icons.Filled.QrCode2, busy = busy, spread = true)
        }
        return
    }

    val pix = current.second
    val qr = remember(pix.copyPaste) { qrBitmap(pix.copyPaste, 360).asImageBitmap() }
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(20.dp)) {
        Box(Modifier.clip(RoundedCornerShape(16.dp)).border(1.dp, Kliq.Borda, RoundedCornerShape(16.dp)).background(Color.White).padding(12.dp)) {
            Image(qr, t("QR code do Pix"), Modifier.size(192.dp), filterQuality = FilterQuality.None)
        }
        Muted(tr("Abra o app do seu banco, escolha <b>Pagar com Pix</b> e aponte a câmera. O código vale até {time}.", "time" to isoTime(pix.expiresAt)), align = TextAlign.Center)
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Kliq.Broto).border(1.dp, Kliq.Borda, RoundedCornerShape(16.dp)).padding(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(pix.copyPaste, Modifier.padding(horizontal = 8.dp, vertical = 4.dp), fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = Kliq.Floresta)
            SecondaryButton(
                if (copied) t("Copiado") else t("Copiar código"),
                {
                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("pix", pix.copyPaste))
                    copied = true
                },
                icon = if (copied) Icons.Filled.Check else Icons.Filled.ContentCopy,
                iconTint = if (copied) Kliq.Floresta else Kliq.Noite,
            )
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SmallSpinner(Kliq.Ardosia, 14.dp)
            Text(t("Aguardando o pagamento…"), fontSize = 14.sp, color = Kliq.Ardosia)
        }
        pix.testUrl?.let { url ->
            Row(
                Modifier.clip(RoundedCornerShape(8.dp)).clickable { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } }.padding(4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(Icons.Filled.Science, null, Modifier.size(14.dp), tint = Kliq.Floresta)
                Text(t("Simular o pagamento (modo de teste)"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Floresta)
                Icon(Icons.AutoMirrored.Filled.OpenInNew, null, Modifier.size(14.dp), tint = Kliq.Floresta)
            }
        }
        if (note.isNotEmpty()) Muted(note, align = TextAlign.Center)
        PrimaryButton(if (checking) t("Conferindo…") else t("Já paguei"), ::checkNow, Modifier.fillMaxWidth(), icon = Icons.Filled.Check, busy = checking, spread = true)
    }
}

@Composable
private fun CardForm(purchase: Purchase, onDone: () -> Unit, onPending: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var widget by remember { mutableStateOf<CardMultilineWidget?>(null) }
    val total = purchase.total
    // 3D Secure: o resultado volta por aqui e destrava o pagamento em andamento
    val holder = remember { arrayOfNulls<CardPayment>(1) }
    val launcher = PaymentLauncher.rememberLauncher(STRIPE_KEY, null) { result -> holder[0]?.pendingAuth?.complete(result) }
    val payment = remember(launcher) { CardPayment(context, launcher).also { holder[0] = it } }

    fun submit() {
        val w = widget ?: return
        error = ""
        busy = true
        scope.launch {
            try {
                if (payment.pay(purchase, w)) onDone() else onPending()
            } catch (e: Exception) {
                error = e.userMessage(e.payMessage())
            } finally {
                busy = false
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        // Campos da Stripe: o número do cartão nunca passa pelo Kliq
        AndroidView(
            factory = { ctx -> CardMultilineWidget(ContextThemeWrapper(ctx, R.style.Theme_Kliq_Stripe)).also { widget = it } },
            modifier = Modifier.fillMaxWidth(),
        )
        Muted(
            when {
                purchase.recurring -> t("O valor de {price} é cobrado automaticamente todo mês. Cancele quando quiser.", "price" to brl(total))
                purchase.months == 12 -> t("Cobrança única de {price}, válida por 12 meses.", "price" to brl(total))
                else -> t("Cobrança única de {price}, válida por 1 mês.", "price" to brl(total))
            },
        )
        if (error.isNotEmpty()) AlertBox(error)
        PrimaryButton(if (busy) t("Processando…") else purchase.submitLabel, ::submit, Modifier.fillMaxWidth(), icon = Icons.Filled.Lock, busy = busy, enabled = widget != null, spread = true)
    }
}

@Composable
internal fun MethodOption(active: Boolean, onClick: () -> Unit, icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, text: String) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(if (active) Kliq.Broto else Color.White)
            .border(2.dp, if (active) Kliq.Floresta else Kliq.Borda, RoundedCornerShape(16.dp)).clickable(onClick = onClick).padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(if (active) Kliq.Noite else Kliq.Broto), contentAlignment = Alignment.Center) {
            Icon(icon, null, Modifier.size(18.dp), tint = if (active) Kliq.Lima else Kliq.Floresta)
        }
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold)
            Text(text, fontSize = 14.sp, color = Kliq.Ardosia)
        }
    }
}

@Composable
private fun Summary(plan: Plan, period: String, modifier: Modifier) {
    val total = chargeCents(plan, period)
    Column(
        modifier.fillMaxWidth().shadow(24.dp, RoundedCornerShape(20.dp), spotColor = Color(0x8C195609)).clip(RoundedCornerShape(20.dp)).background(Kliq.Noite).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        Text(t("Resumo").uppercase(I18n.locale), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.7.sp, color = Kliq.Lima)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            Text(t("Plano {name}", "name" to plan.name), fontSize = 20.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            Text(if (period == "annual") t("Anual") else t("Mensal"), fontSize = 14.sp, color = Kliq.SalviaClara)
        }
        Column {
            Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.BordaEscura))
            Column(Modifier.padding(vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DetailRow(t("Valor mensal"), brl(if (period == "annual") plan.annualMonthlyCents else plan.monthlyCents), Kliq.SalviaClara, Color.White)
                if (period == "annual") DetailRow(t("Economia no ano"), "− " + brl(annualSavingsCents(plan)), Kliq.SalviaClara, Kliq.Lima)
                DetailRow(t("Profissionais incluídos"), t("até {n}", "n" to INCLUDED_PROFESSIONALS), Kliq.SalviaClara, Color.White)
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.BordaEscura))
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            Text(if (period == "annual") t("Total no ano") else t("Total por mês"), fontWeight = FontWeight.SemiBold, color = Color.White)
            Text(brl(total), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 24.sp, color = Color.White)
        }
        Text(t("Profissional extra: + {price} por mês cada, acima de {n}.", "price" to brl(EXTRA_PROFESSIONAL_CENTS), "n" to INCLUDED_PROFESSIONALS), fontSize = 12.sp, color = Kliq.SalviaClara)
    }
}

/* ---------- 3. Confirmação ---------- */

@Composable
private fun Done(plan: Plan, period: String, method: String, onAgenda: () -> Unit) {
    KCard(Modifier.fillMaxWidth().enter(1)) {
        Column(Modifier.fillMaxWidth().padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(20.dp)) {
            Box(Modifier.size(64.dp).clip(CircleShape).background(Kliq.Broto), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.CheckCircle, null, Modifier.size(34.dp), tint = Kliq.Floresta)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(t("Plano {name} ativado", "name" to plan.name), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 24.sp, textAlign = TextAlign.Center)
                Muted(
                    t(if (period == "annual") "Assinatura anual paga com {method}." else "Assinatura mensal paga com {method}.", "method" to t(METHOD_LABEL[method] ?: method)) +
                        if (period == "monthly" && method != "pix") " " + t("A renovação é automática; cancele quando quiser nesta tela.") else "",
                    align = TextAlign.Center,
                )
            }
            PrimaryButton(t("Ir para a agenda"), onAgenda, Modifier.fillMaxWidth(), spread = true)
        }
    }
}
