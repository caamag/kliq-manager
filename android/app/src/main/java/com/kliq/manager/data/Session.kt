package com.kliq.manager.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.kliq.manager.BuildConfig
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.JsonObject

/**
 * Sessão do app (equivale ao AuthProvider do site): estabelecimento + quem está logado.
 * Estado observável pelo Compose.
 */
object Session {
    var establishment by mutableStateOf<Establishment?>(null)
    var me by mutableStateOf<Me?>(null)
    /** Carregando a sessão salva (começa ligado quando há token, como no site) */
    var loading by mutableStateOf(TokenStore.get() != null)
        private set

    /** A abertura da marca roda uma vez por sessão (o site usa sessionStorage) */
    var introSeen = false

    val isAdmin get() = me?.isAdmin == true
    val professional get() = me?.professional

    init {
        Api.onUnauthorized = { logout() }
    }

    /** [manual] = o usuário tocou em sair: este aparelho para de receber push desta conta */
    fun logout(manual: Boolean = false) {
        if (manual) Push.forget(TokenStore.get())
        TokenStore.clear()
        establishment = null
        me = null
        Billing.status = null
    }

    private suspend fun loadSession() = coroutineScope {
        val est = async { Api.get<Establishment>("/establishment") }
        val who = async { Api.get<Me>("/me") }
        me = who.await()
        establishment = est.await()
    }

    /** Ao abrir o app com token salvo: carrega a sessão ou volta ao login */
    suspend fun refresh() {
        if (TokenStore.get() == null) { loading = false; return }
        loading = true
        try {
            loadSession()
        } catch (e: Exception) {
            logout()
        } finally {
            loading = false
        }
    }

    private suspend fun start(token: String) {
        TokenStore.set(token)
        introSeen = false
        loadSession()
    }

    suspend fun login(email: String, password: String) {
        val res = Api.send<TokenResponse, JsonObject>("/auth/login", "POST", buildJsonObject {
            put("email", email.trim())
            put("password", password)
        })
        start(res.token)
    }

    suspend fun register(name: String, email: String, password: String) {
        val res = Api.send<TokenResponse, JsonObject>("/auth/register", "POST", buildJsonObject {
            put("name", name.trim())
            put("email", email.trim())
            put("password", password)
        })
        start(res.token)
    }
}

/* ---------- Planos e assinatura (lib/plans.ts e lib/billing.ts) ---------- */

enum class Feature { AGENDA, EQUIPE, FUNCIONAMENTO, ESTABELECIMENTO, PRODUTOS, RESULTADOS }

data class Plan(
    val id: String,
    val name: String,
    val tagline: String,
    val monthlyCents: Int,
    val annualMonthlyCents: Int,
    val features: List<Feature>,
    val popular: Boolean = false,
)

private val STANDARD_FEATURES = listOf(Feature.AGENDA, Feature.EQUIPE, Feature.FUNCIONAMENTO, Feature.ESTABELECIMENTO)

/** Só exibição: o valor cobrado vem do backend (backend/src/billing/plans.ts — mantenha iguais) */
val PLANS = listOf(
    Plan("standard", "Standard", "Para organizar a agenda e receber agendamentos online.", 4499, 3999, STANDARD_FEATURES),
    Plan("pro", "Pro", "Tudo do Standard, com vendas de produtos e resultados do negócio.", 7999, 6999, STANDARD_FEATURES + listOf(Feature.PRODUTOS, Feature.RESULTADOS), popular = true),
)

val FEATURE_LABELS = listOf(
    Feature.AGENDA to "Agenda completa com calendário",
    Feature.EQUIPE to "Equipe e serviços",
    Feature.FUNCIONAMENTO to "Horário de funcionamento",
    Feature.ESTABELECIMENTO to "Estabelecimento, link e QR code",
    Feature.PRODUTOS to "Produtos e controle de estoque",
    Feature.RESULTADOS to "Resultados e faturamento",
)

const val INCLUDED_PROFESSIONALS = 5
/** Vaga extra na equipe: por mês, ou 12 meses com 12% de desconto (backend/src/billing/plans.ts) */
const val EXTRA_PROFESSIONAL_CENTS = 899
const val SEAT_ANNUAL_DISCOUNT = 0.12
val SEAT_ANNUAL_CENTS = Math.round(EXTRA_PROFESSIONAL_CENTS * 12 * (1 - SEAT_ANNUAL_DISCOUNT)).toInt()
const val MAX_SEATS_PER_PURCHASE = 20

fun seatChargeCents(quantity: Int, period: String) = quantity * if (period == "monthly") EXTRA_PROFESSIONAL_CENTS else SEAT_ANNUAL_CENTS
fun seatAnnualSavingsCents(quantity: Int) = quantity * EXTRA_PROFESSIONAL_CENTS * 12 - seatChargeCents(quantity, "annual")

fun getPlan(id: String) = PLANS.first { it.id == id }
fun chargeCents(plan: Plan, period: String) = if (period == "monthly") plan.monthlyCents else plan.annualMonthlyCents * 12
fun annualSavingsCents(plan: Plan) = (plan.monthlyCents - plan.annualMonthlyCents) * 12

object Billing {
    var status by mutableStateOf<BillingStatus?>(null)

    val enforced get() = BuildConfig.BILLING_ENFORCED

    /** Igual ao useEntitlements do site: sem bloqueio ligado (ou carregando), tudo liberado */
    fun can(feature: Feature): Boolean {
        if (!enforced) return true
        val s = status ?: return true
        val plan = if (s.active) s.plan else null
        return plan != null && getPlan(plan).features.contains(feature)
    }

    suspend fun refresh() {
        status = Api.get<BillingStatus>("/billing/status")
    }

    suspend fun checkout(req: CheckoutRequest): CheckoutResult = Api.send("/billing/checkout", "POST", req)

    suspend fun checkoutSeats(req: SeatsCheckoutRequest): CheckoutResult = Api.send("/billing/seats/checkout", "POST", req)

    /** Limite de profissionais da conta (5 do plano + vagas extras ativas) */
    val professionalLimit get() = status?.seats?.limit ?: INCLUDED_PROFESSIONALS

    /** Pacote a renovar ao abrir a tela de vagas (null = compra nova) */
    var renewPackId by mutableStateOf<String?>(null)

    suspend fun sync(id: String): SyncResult {
        val res = Api.request("/billing/payments/$id/sync", SyncResult.serializer(), "POST")
        status = res.billing
        return res
    }

    suspend fun setAutoRenew(on: Boolean): BillingStatus {
        val res = Api.request("/billing/auto-renew/${if (on) "resume" else "cancel"}", BillingStatus.serializer(), "POST")
        status = res
        return res
    }
}
