package com.kliq.manager.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

/** Tipos da API — espelham frontend/src/lib/types.ts */

@Serializable
data class Hour(val weekday: Int, val isOpen: Boolean, val open: String, val close: String)

@Serializable
data class Establishment(
    val id: String,
    val name: String,
    val slug: String,
    val email: String,
    val phone: String? = null,
    val address: String? = null,
    val hours: List<Hour> = emptyList(),
)

@Serializable
data class Service(
    val id: String,
    val name: String,
    val description: String? = null,
    val durationMin: Int,
    val priceCents: Int,
    val active: Boolean = true,
)

@Serializable
data class Shift(val weekday: Int, val start: String, val end: String)

@Serializable
data class Professional(
    val id: String,
    val name: String,
    val phone: String? = null,
    val email: String? = null,
    val active: Boolean = true,
    val hasAccess: Boolean = false,
    val serviceIds: List<String> = emptyList(),
    val shifts: List<Shift> = emptyList(),
    /** false = além do limite de vagas: continua cadastrado, mas fora do agendamento online */
    val bookable: Boolean = true,
)

@Serializable
data class ServiceRef(val id: String, val name: String, val durationMin: Int, val priceCents: Int)

/** Quem está logado. O servidor manda `role` e, para o profissional, o próprio perfil. */
@Serializable
data class Me(
    val role: String,
    val professional: Professional? = null,
    val services: List<ServiceRef> = emptyList(),
) {
    val isAdmin get() = role == "admin"
}

@Serializable
data class NamedRef(val id: String = "", val name: String, val durationMin: Int = 0)

@Serializable
data class EstablishmentRef(val name: String, val slug: String, val address: String? = null, val phone: String? = null)

@Serializable
data class Appointment(
    val id: String,
    val code: String,
    val status: String,
    val cancelledByCustomer: Boolean = false,
    val date: String,
    val start: String,
    val end: String,
    val priceCents: Int,
    val customerName: String,
    val customerPhone: String,
    val customerEmail: String = "",
    val service: NamedRef,
    val professional: NamedRef,
    val establishment: EstablishmentRef? = null,
) {
    val confirmed get() = status == "CONFIRMED"
}

@Serializable
data class Slot(val time: String, val available: Boolean)

@Serializable
data class Product(val id: String, val name: String, val description: String? = null, val priceCents: Int, val stock: Int)

@Serializable
data class ProductSale(
    val id: String,
    val productId: String,
    val productName: String,
    val quantity: Int,
    val unitPriceCents: Int,
    val totalCents: Int,
    val date: String,
    val createdAt: String = "",
)

@Serializable
data class TimeOff(val id: String, val professionalId: String, val professionalName: String, val date: String, val reason: String? = null)

@Serializable
data class Ranked(val id: String, val name: String, val count: Int, val revenueCents: Int)

@Serializable
data class ProductRank(val id: String, val name: String, val units: Int, val revenueCents: Int)

@Serializable
data class ReportMonth(
    val month: String,
    val servicesCount: Int,
    val servicesCents: Int,
    val productsUnits: Int,
    val productsCents: Int,
    val cancelled: Int,
)

@Serializable
data class ReportTotals(
    val revenueCents: Int,
    val servicesCents: Int,
    val productsCents: Int,
    val servicesCount: Int,
    val productsUnits: Int,
    val avgTicketCents: Int,
    val cancelRate: Double,
    val uniqueCustomers: Int,
    val stockValueCents: Int = 0,
)

@Serializable
data class IdName(val id: String, val name: String)

@Serializable
data class MatrixCell(val serviceId: String, val professionalId: String, val count: Int, val revenueCents: Int)

@Serializable
data class Matrix(val services: List<IdName>, val professionals: List<IdName>, val cells: List<MatrixCell>)

@Serializable
data class Report(
    val from: String,
    val to: String,
    val months: List<ReportMonth>,
    val totals: ReportTotals,
    val byService: List<Ranked>,
    val byProfessional: List<Ranked>,
    val byProduct: List<ProductRank>,
    val matrix: Matrix,
    val weekdays: List<Int>,
)

@Serializable
data class TokenResponse(val token: String)

@Serializable
data class DeleteResult(val deactivated: Boolean? = null)

/* ---------- Assinatura (Stripe) ---------- */

@Serializable
data class BillingStatus(
    val enabled: Boolean = false,
    val plan: String? = null,
    val period: String? = null,
    val expiresAt: String? = null,
    val active: Boolean = false,
    val inGrace: Boolean = false,
    val autoRenew: Boolean = false,
    val subscription: Boolean = false,
    val seats: SeatInfo? = null,
)

/** Vagas da equipe: incluídas no plano + pacotes extras comprados (cobrança única, renovada à mão) */
@Serializable
data class SeatInfo(val included: Int = 5, val extra: Int = 0, val limit: Int = 5, val packs: List<SeatPack> = emptyList())

@Serializable
data class SeatPack(val id: String, val quantity: Int, val expiresAt: String, val active: Boolean = true, val inGrace: Boolean = false)

/** Compra de vagas: [quantity] para um pacote novo ou [packId] para renovar um pacote (mesma quantidade) */
@Serializable
data class SeatsCheckoutRequest(
    val period: String,
    val method: String,
    val quantity: Int? = null,
    val packId: String? = null,
    val paymentMethodId: String? = null,
)

@Serializable
data class PixCharge(val copyPaste: String, val imageUrl: String? = null, val expiresAt: String, val testUrl: String? = null)

@Serializable
data class CheckoutResult(val id: String, val status: String, val pix: PixCharge? = null, val clientSecret: String? = null)

@Serializable
data class SyncResult(val id: String, val status: String, val billing: BillingStatus)

@Serializable
data class CheckoutRequest(
    val plan: String,
    val period: String,
    val method: String,
    @SerialName("paymentMethodId") val paymentMethodId: String? = null,
)

/** Corpo de erro do Nest: `message` pode ser texto ou lista */
@Serializable
internal data class ErrorBody(val message: kotlinx.serialization.json.JsonElement? = null, val extra: JsonObject? = null)
