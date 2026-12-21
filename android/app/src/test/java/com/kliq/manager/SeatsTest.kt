package com.kliq.manager

import com.kliq.manager.data.BillingStatus
import com.kliq.manager.data.EXTRA_PROFESSIONAL_CENTS
import com.kliq.manager.data.SEAT_ANNUAL_CENTS
import com.kliq.manager.data.SeatsCheckoutRequest
import com.kliq.manager.data.Api
import com.kliq.manager.data.seatAnnualSavingsCents
import com.kliq.manager.data.seatChargeCents
import kotlinx.serialization.encodeToString
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Vagas extras: preços iguais ao backend (backend/src/billing/plans.ts) e formato da API */
class SeatsTest {
    @Test fun precos() {
        assertEquals(899, EXTRA_PROFESSIONAL_CENTS)
        assertEquals(9493, SEAT_ANNUAL_CENTS) // 8,99 × 12 com 12% de desconto
        assertEquals(1798, seatChargeCents(2, "monthly"))
        assertEquals(18986, seatChargeCents(2, "annual"))
        assertEquals(2590, seatAnnualSavingsCents(2))
    }

    @Test fun compraERenovacao() {
        val nova = Api.json.encodeToString(SeatsCheckoutRequest("annual", "pix", quantity = 3))
        assertEquals("""{"period":"annual","method":"pix","quantity":3}""", nova)
        val renova = Api.json.encodeToString(SeatsCheckoutRequest("monthly", "card", packId = "pack-9", paymentMethodId = "pm_1"))
        assertEquals("""{"period":"monthly","method":"card","packId":"pack-9","paymentMethodId":"pm_1"}""", renova)
    }

    @Test fun statusComVagas() {
        val s = Api.json.decodeFromString<BillingStatus>(
            """{"enabled":true,"active":false,"seats":{"included":5,"extra":2,"limit":7,"packs":[{"id":"p1","quantity":2,"expiresAt":"2027-01-20T10:00:00.000Z","active":true,"inGrace":false}]}}""",
        )
        assertEquals(7, s.seats?.limit)
        assertTrue(s.seats!!.packs.single().active)
        assertFalse(s.seats!!.packs.single().inGrace)
    }
}
