package com.kliq.manager.i18n

import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/** Formatação de datas, valores e telefones — mesmas regras do frontend (lib/format.ts) */
private class Names(val weekdays: List<String>, val weekdaysShort: List<String>, val months: List<String>, val monthsShort: List<String>)

private val NAMES = mapOf(
    Lang.PT to Names(
        listOf("Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"),
        listOf("Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"),
        listOf("janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"),
        listOf("jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"),
    ),
    Lang.EN to Names(
        listOf("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"),
        listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"),
        listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"),
        listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"),
    ),
    Lang.ES to Names(
        listOf("Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"),
        listOf("Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"),
        listOf("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"),
        listOf("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"),
    ),
)
private val names get() = NAMES.getValue(I18n.lang)

/** Exibição começando na segunda-feira (0 = domingo) */
val WEEK_ORDER = listOf(1, 2, 3, 4, 5, 6, 0)

fun weekdayName(wd: Int) = names.weekdays[wd]
fun weekdayShort(wd: Int) = names.weekdaysShort[wd]
fun weekdaysShort() = names.weekdaysShort
fun monthLong(ym: String) = names.months[ym.substring(5, 7).toInt() - 1]
fun monthShort(ym: String) = names.monthsShort[ym.substring(5, 7).toInt() - 1]

/** Valores em reais ("R$" em todos os idiomas); separadores seguem o idioma */
fun brl(cents: Int): String = "R$ " + brlAmount(cents)

fun brlAmount(cents: Int): String {
    val nf = NumberFormat.getNumberInstance(I18n.locale)
    nf.minimumFractionDigits = if (cents % 100 != 0) 2 else 0
    nf.maximumFractionDigits = 2
    val s = nf.format(cents / 100.0)
    return if (cents < 0) s else s
}

fun num(v: Double, maxDecimals: Int = 1): String {
    val nf = NumberFormat.getNumberInstance(I18n.locale)
    nf.maximumFractionDigits = maxDecimals
    return nf.format(v)
}

fun duration(min: Int): String {
    val h = min / 60
    val m = min % 60
    if (h == 0) return "$m min"
    return if (m != 0) "${h}h ${m}min" else "${h}h"
}

private fun parse(date: String): LocalDate = LocalDate.parse(date)
/** 0 = domingo, como no JS */
fun weekdayOf(date: String) = parse(date).dayOfWeek.value % 7
fun addDays(date: String, n: Int): String = parse(date).plusDays(n.toLong()).toString()

data class DayParts(val dow: String, val num: String, val month: String)
fun dayParts(date: String): DayParts {
    val d = parse(date)
    return DayParts(names.weekdaysShort[d.dayOfWeek.value % 7], d.dayOfMonth.toString().padStart(2, '0'), names.monthsShort[d.monthValue - 1])
}

/** "Terça, 08 de dezembro" / "Tuesday, December 08" / "Martes, 08 de diciembre" */
fun longDate(date: String): String {
    val d = parse(date)
    val day = d.dayOfMonth.toString().padStart(2, '0')
    val wd = names.weekdays[d.dayOfWeek.value % 7]
    val month = names.months[d.monthValue - 1]
    return if (I18n.lang == Lang.EN) "$wd, $month $day" else "$wd, $day de $month"
}

fun longDateYear(date: String): String {
    val y = parse(date).year
    return if (I18n.lang == Lang.EN) "${longDate(date)}, $y" else "${longDate(date)} de $y"
}

/** Primeiro e último dia do mês de `date`, deslocado `offset` meses */
fun monthRange(date: String, offset: Int = 0): Pair<String, String> {
    val first = parse(date).withDayOfMonth(1).plusMonths(offset.toLong())
    return first.toString() to first.plusMonths(1).minusDays(1).toString()
}

/** "Dezembro de 2026" / "December 2026" */
fun monthName(date: String): String {
    val m = monthLong(date)
    val s = if (I18n.lang == Lang.EN) "$m ${date.take(4)}" else "$m de ${date.take(4)}"
    return s.replaceFirstChar { it.uppercase() }
}

/** Hoje no fuso de São Paulo */
fun todayLocal(): String = LocalDate.now(ZoneId.of("America/Sao_Paulo")).toString()

fun nowMinutes(): Int {
    val n = java.time.LocalTime.now()
    return n.hour * 60 + n.minute
}

fun toMin(hhmm: String) = hhmm.substring(0, 2).toInt() * 60 + hhmm.substring(3, 5).toInt()

fun onlyDigits(v: String) = v.filter { it.isDigit() }.take(11)

fun maskPhone(v: String): String {
    val d = onlyDigits(v)
    return when {
        d.isEmpty() -> ""
        d.length <= 2 -> "(${d}"
        d.length <= 6 -> "(${d.take(2)}) ${d.drop(2)}"
        d.length <= 10 -> "(${d.take(2)}) ${d.substring(2, 6)}-${d.drop(6)}"
        else -> "(${d.take(2)}) ${d.substring(2, 7)}-${d.drop(7)}"
    }
}

fun initials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    if (parts.isEmpty()) return ""
    val first = parts[0].take(1)
    val second = if (parts.size > 1) parts.last().take(1) else parts[0].drop(1).take(1)
    return (first + second).uppercase()
}

val EMAIL_RE = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")

/** "R$ 45,00" -> centavos; null quando inválido */
fun parsePriceCents(text: String): Int? {
    if (text.isBlank()) return null
    val v = text.replace(".", "").replace(",", ".").toDoubleOrNull() ?: return null
    if (v < 0) return null
    return Math.round(v * 100).toInt()
}

fun centsToInput(cents: Int) = String.format(java.util.Locale.US, "%.2f", cents / 100.0).replace('.', ',')

/** Data/hora ISO do servidor para exibição ("17 de dezembro de 2026" / "14:30") */
fun isoDateLong(iso: String): String = runCatching {
    val zdt = java.time.OffsetDateTime.parse(iso).atZoneSameInstant(ZoneId.systemDefault())
    DateTimeFormatter.ofPattern(if (I18n.lang == Lang.EN) "MMMM dd, yyyy" else "dd 'de' MMMM 'de' yyyy", I18n.locale).format(zdt)
}.getOrDefault(iso.take(10))

fun isoTime(iso: String): String = runCatching {
    val zdt = java.time.OffsetDateTime.parse(iso).atZoneSameInstant(ZoneId.systemDefault())
    DateTimeFormatter.ofPattern("HH:mm").format(zdt)
}.getOrDefault("")
