package com.kliq.manager

import com.kliq.manager.data.PLANS
import com.kliq.manager.data.annualSavingsCents
import com.kliq.manager.data.chargeCents
import com.kliq.manager.i18n.addDays
import com.kliq.manager.i18n.centsToInput
import com.kliq.manager.i18n.maskPhone
import com.kliq.manager.i18n.monthRange
import com.kliq.manager.i18n.onlyDigits
import com.kliq.manager.i18n.parsePriceCents
import com.kliq.manager.i18n.toMin
import com.kliq.manager.i18n.weekdayOf
import com.kliq.manager.ui.screens.Period
import com.kliq.manager.ui.screens.periodRange
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Regras puras que precisam bater com o site (frontend/src/lib/format.ts e plans.ts) */
class FormatTest {
    @Test fun telefone() {
        assertEquals("11999998888", onlyDigits("(11) 99999-8888 ramal"))
        assertEquals("(11) 99999-8888", maskPhone("11999998888"))
    }

    @Test fun preco() {
        assertEquals(4550, parsePriceCents("45,50"))
        assertEquals(4500, parsePriceCents("45"))
        assertNull(parsePriceCents("abc"))
        assertEquals("45,50", centsToInput(4550))
    }

    @Test fun datas() {
        assertEquals(0, weekdayOf("2026-12-13")) // domingo
        assertEquals("2027-01-01", addDays("2026-12-31", 1))
        assertEquals(570, toMin("09:30"))
        assertEquals("2026-12-01" to "2026-12-31", monthRange("2026-12-17"))
        assertEquals("2027-02-01" to "2027-02-28", monthRange("2026-12-17", 2))
    }

    @Test fun periodosDaAgenda() {
        val today = "2026-12-17" // quinta
        assertEquals(today to today, periodRange(Period.Today, today))
        assertEquals("2026-12-13" to "2026-12-19", periodRange(Period.Week, today))
        assertEquals("2026-12-01" to "2026-12-31", periodRange(Period.Month, today))
    }

    @Test fun planos() {
        val pro = PLANS.first { it.id == "pro" }
        assertEquals(7999, chargeCents(pro, "monthly"))
        assertEquals(6999 * 12, chargeCents(pro, "annual"))
        assertEquals(12000, annualSavingsCents(pro))
    }
}
