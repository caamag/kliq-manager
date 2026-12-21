package com.kliq.manager.i18n

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import java.util.Locale

/**
 * Idiomas do Kliq: português (padrão), inglês e espanhol — o mesmo esquema do site.
 * O texto em português é a própria chave: `t("Salvar")` devolve "Salvar", "Save" ou "Guardar".
 * As traduções vêm de frontend/src/lib/translations.ts (ver scripts/gen-translations.mjs).
 */
enum class Lang(val short: String, val label: String, val tag: String) {
    PT("PT", "Português", "pt-BR"),
    EN("EN", "English", "en-US"),
    ES("ES", "Español", "es-ES");

    val locale: Locale get() = Locale.forLanguageTag(tag)
}

/** Valor que aparece em negrito dentro de [tr] (equivale ao <strong> do site) */
data class Bold(val text: String)

object I18n {
    private const val PREFS = "kliq"
    private const val KEY = "kliq.lang"

    /** Estado observável: ler [lang] dentro de um @Composable faz a tela redesenhar ao trocar de idioma */
    var lang by mutableStateOf(Lang.PT)
        private set

    private var prefs: android.content.SharedPreferences? = null

    fun init(context: Context) {
        prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val saved = prefs?.getString(KEY, null)
        lang = Lang.entries.firstOrNull { it.name.equals(saved, true) } ?: detect()
    }

    /** Sem escolha salva: o idioma do aparelho (português se não for inglês nem espanhol) */
    private fun detect(): Lang = when (Locale.getDefault().language) {
        "en" -> Lang.EN
        "es" -> Lang.ES
        else -> Lang.PT
    }

    fun set(value: Lang) {
        prefs?.edit()?.putString(KEY, value.name)?.apply()
        lang = value
    }

    val locale: Locale get() = lang.locale

    internal fun lookup(text: String): String {
        if (lang == Lang.PT) return text
        val entry = Translations.table[text] ?: ANDROID_ONLY[text] ?: return text
        return entry[if (lang == Lang.EN) 0 else 1]
    }
}

/** Textos que só existem no app (o resto vem do site, em Translations.kt) */
private val ANDROID_ONLY: Map<String, Array<String>> = mapOf(
    "Venda produtos e veja o faturamento em Resultados." to arrayOf("Sell products and see your revenue in Results.", "Vende productos y mira la facturación en Resultados."),
    "Compartilhar cartaz" to arrayOf("Share poster", "Compartir cartel"),
    "Não foi possível gerar o PDF." to arrayOf("Couldn’t generate the PDF.", "No se pudo generar el PDF."),
    "Pague com Pix à vista ou cartão de crédito." to arrayOf("Pay with Pix upfront or by credit card.", "Paga con Pix al contado o con tarjeta de crédito."),
    "Confira os dados do cartão." to arrayOf("Check your card details.", "Revisa los datos de la tarjeta."),
    "Novos agendamentos e cancelamentos feitos pelos clientes." to arrayOf("New bookings and cancellations made by customers.", "Nuevas reservas y cancelaciones hechas por los clientes."),
)

private val VAR = Regex("""\{(\w+)\}""")

private fun interpolate(s: String, vars: Map<String, Any?>): String =
    if (vars.isEmpty()) s else VAR.replace(s) { m -> vars[m.groupValues[1]]?.let { v -> if (v is Bold) v.text else v.toString() } ?: m.value }

/** Texto traduzido. `{nome}` é trocado pelo valor em `vars`. */
fun t(text: String, vararg vars: Pair<String, Any?>): String = interpolate(I18n.lookup(text), vars.toMap())

/**
 * Como [t], mas com estilo: `<b>…</b>` vira negrito, `<i>…</i>` itálico e valores [Bold] ficam em negrito.
 */
fun tr(text: String, vararg vars: Pair<String, Any?>): AnnotatedString {
    val s = I18n.lookup(text)
    val map = vars.toMap()
    val re = Regex("""<b>(.*?)</b>|<i>(.*?)</i>|\{(\w+)\}""")
    return buildAnnotatedString {
        var last = 0
        for (m in re.findAll(s)) {
            if (m.range.first > last) append(s.substring(last, m.range.first))
            val (b, i, k) = m.destructured
            when {
                m.value.startsWith("<b>") -> withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(interpolate(b, map)) }
                m.value.startsWith("<i>") -> withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(interpolate(i, map)) }
                else -> when (val v = map[k]) {
                    is Bold -> withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(v.text) }
                    null -> if (map.containsKey(k)) append("") else append(m.value)
                    else -> append(v.toString())
                }
            }
            last = m.range.last + 1
        }
        if (last < s.length) append(s.substring(last))
    }
}

/**
 * Mensagens de erro do servidor (sempre em português): traduz as conhecidas,
 * inclusive as que têm números ou nomes no meio. Desconhecidas passam como vieram.
 */
private val SERVER_TEMPLATES = listOf(
    "Estoque insuficiente: há {n} unidade(s) de {name}.",
    "O limite é de {n} profissionais por estabelecimento.",
    "Só é possível agendar com até {n} dias de antecedência.",
)

fun translateServer(message: String): String {
    if (I18n.lang == Lang.PT) return message
    if (Translations.table.containsKey(message)) return t(message)
    for (tpl in SERVER_TEMPLATES) {
        val names = mutableListOf<String>()
        val pattern = Regex.escape(tpl).let { esc ->
            // Regex.escape usa \Q…\E: reabre o trecho em volta de cada {variável}
            Regex("""\{(\w+)\}""").replace(esc) { m -> names += m.groupValues[1]; "\\E(.+?)\\Q" }
        }
        val m = Regex("^$pattern$").find(message) ?: continue
        return t(tpl, *names.mapIndexed { i, k -> k to m.groupValues[i + 1] }.toTypedArray())
    }
    return message
}
