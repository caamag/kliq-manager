package com.kliq.manager.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddBox
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Inventory
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Api
import com.kliq.manager.data.Product
import com.kliq.manager.data.ProductSale
import com.kliq.manager.data.userMessage
import com.kliq.manager.i18n.Bold
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.addDays
import com.kliq.manager.i18n.brl
import com.kliq.manager.i18n.centsToInput
import com.kliq.manager.i18n.dayParts
import com.kliq.manager.i18n.parsePriceCents
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.todayLocal
import com.kliq.manager.i18n.tr
import com.kliq.manager.ui.components.AlertBox
import com.kliq.manager.ui.components.ConfirmHost
import com.kliq.manager.ui.components.IconCircle
import com.kliq.manager.ui.components.KCard
import com.kliq.manager.ui.components.KField
import com.kliq.manager.ui.components.KModal
import com.kliq.manager.ui.components.Muted
import com.kliq.manager.ui.components.PageHeader
import com.kliq.manager.ui.components.Pill
import com.kliq.manager.ui.components.PrimaryButton
import com.kliq.manager.ui.components.SectionTitle
import com.kliq.manager.ui.components.Spinner
import com.kliq.manager.ui.components.Tile
import com.kliq.manager.ui.components.TileGrid
import com.kliq.manager.ui.components.TileStyle
import com.kliq.manager.ui.components.WarningBanner
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.components.rememberConfirm
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.Sora
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

private const val LOW_STOCK = 3

private sealed interface ProdEditing {
    data class Edit(val item: Product?) : ProdEditing
    data class Sell(val item: Product) : ProdEditing
    data class Restock(val item: Product) : ProdEditing
}

@Composable
fun ProductsScreen() {
    var products by remember { mutableStateOf<List<Product>?>(null) }
    var sales by remember { mutableStateOf<List<ProductSale>>(emptyList()) }
    var query by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<ProdEditing?>(null) }
    var error by remember { mutableStateOf("") }
    var reload by remember { mutableIntStateOf(0) }
    val confirm = rememberConfirm()
    val scope = rememberCoroutineScope()
    I18n.lang

    val today = remember { todayLocal() }
    val monthStart = "${today.take(7)}-01"

    LaunchedEffect(reload) {
        try {
            coroutineScope {
                val p = async { Api.get<List<Product>>("/products") }
                val s = async { Api.get<List<ProductSale>>("/products/sales?from=${addDays(today, -60)}&to=$today") }
                products = p.await(); sales = s.await()
            }
        } catch (e: Exception) {
            error = e.userMessage()
        }
    }

    val all = products ?: emptyList()
    val q = query.trim().lowercase()
    val list = all.filter { q.isEmpty() || it.name.lowercase().contains(q) || it.description?.lowercase()?.contains(q) == true }
    val units = all.sumOf { it.stock }
    val stockValue = all.sumOf { it.stock * it.priceCents }
    val monthSales = sales.filter { it.date >= monthStart }
    val monthUnits = monthSales.sumOf { it.quantity }
    val monthRevenue = monthSales.sumOf { it.totalCents }
    val alerts = all.filter { it.stock <= LOW_STOCK }

    fun remove(p: Product) = scope.launch {
        if (!confirm.ask(t("Remover produto?"), tr("{name} sai do catálogo e o histórico de vendas dele também é apagado.", "name" to Bold(p.name)), t("Remover produto"))) return@launch
        try { Api.call("/products/${p.id}", "DELETE") } catch (e: Exception) { error = e.userMessage() }
        reload++
    }

    fun undo(s: ProductSale) = scope.launch {
        val ok = confirm.ask(
            t("Desfazer venda?"),
            tr("A venda de {item} ({total}) será apagada e as unidades voltam para o estoque.", "item" to Bold("${s.quantity}× ${s.productName}"), "total" to brl(s.totalCents)),
            t("Desfazer venda"),
        )
        if (!ok) return@launch
        try { Api.call("/products/sales/${s.id}", "DELETE") } catch (e: Exception) { error = e.userMessage() }
        reload++
    }

    Column(Modifier.enter(0)) {
        PageHeader(
            eyebrow = t("Produtos"),
            title = t("Estoque e vendas"),
            description = t("Cadastre o que você vende no balcão, registre cada venda e o estoque baixa sozinho."),
            actions = { PrimaryButton(t("Novo produto"), { editing = ProdEditing.Edit(null) }, icon = Icons.Filled.Add) },
        )
    }
    if (error.isNotEmpty()) AlertBox(error)

    if (products == null) {
        Spinner()
    } else {
        TileGrid(4) { i, m ->
            when (i) {
                0 -> Tile(TileStyle.Green, Icons.Filled.Inventory, t("Unidades em estoque"), "$units", t("{n} produto(s)", "n" to all.size), m)
                1 -> Tile(TileStyle.Slate, Icons.Filled.Inventory2, t("Valor em estoque"), brl(stockValue), t("a preço de venda"), m)
                2 -> Tile(TileStyle.Lime, Icons.Filled.ShoppingBag, t("Vendidos no mês"), "$monthUnits", t("{n} venda(s)", "n" to monthSales.size), m)
                else -> Tile(TileStyle.Dark, Icons.Filled.AccountBalanceWallet, t("Faturamento no mês"), brl(monthRevenue), t("só produtos"), m)
            }
        }

        if (alerts.isNotEmpty()) {
            WarningBanner(
                buildAnnotatedString {
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(t("Atenção ao estoque:")) }
                    append(" ")
                    append(alerts.joinToString(" · ") { "${it.name} (${if (it.stock == 0) t("esgotado") else t("{n} un.", "n" to it.stock)})" })
                },
                Modifier.enter(1),
            )
        }

        // Catálogo e estoque
        KCard(Modifier.fillMaxWidth().enter(2)) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(bottom = 12.dp)) {
                SectionTitle(t("Estoque"), Icons.Filled.Inventory)
                KField(query, { query = it }, placeholder = t("Buscar produto"), leading = Icons.Filled.Search, pill = true)
            }
            when {
                all.isEmpty() -> Muted(t("Nenhum produto ainda. Cadastre o primeiro para controlar o estoque."), Modifier.fillMaxWidth().padding(vertical = 40.dp), align = TextAlign.Center)
                list.isEmpty() -> Muted(t("Nenhum produto encontrado para “{query}”.", "query" to query), Modifier.fillMaxWidth().padding(vertical = 40.dp), align = TextAlign.Center)
                else -> list.forEachIndexed { i, p ->
                    if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                    val out = p.stock == 0
                    val low = !out && p.stock <= LOW_STOCK
                    Column(Modifier.fillMaxWidth().enter(i, stagger = true).padding(vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(Modifier.size(44.dp).clip(RoundedCornerShape(12.dp)).background(Kliq.Broto), contentAlignment = Alignment.Center) {
                                Icon(Icons.Filled.Inventory2, null, Modifier.size(18.dp), tint = Kliq.Floresta)
                            }
                            Column(Modifier.weight(1f)) {
                                Text(p.name, fontWeight = FontWeight.SemiBold)
                                Text(p.description?.takeIf { it.isNotBlank() } ?: t("Sem descrição"), fontSize = 14.sp, color = Kliq.Ardosia, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(brl(p.priceCents), fontFamily = Sora, fontWeight = FontWeight.Bold, color = Kliq.Floresta)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Pill(
                                if (out) t("Esgotado") else t("{n} em estoque", "n" to p.stock),
                                if (out) Kliq.Red50 else if (low) Kliq.Amber50 else Kliq.Broto,
                                if (out) Kliq.Red800 else if (low) Kliq.Amber900 else Kliq.Floresta,
                                icon = if (out || low) Icons.Filled.Warning else null,
                                modifier = Modifier.weight(1f, fill = false),
                            )
                            Box(Modifier.weight(1f))
                            Row(
                                Modifier.alpha(if (out) .4f else 1f).heightIn(min = 36.dp).clip(CircleShape).background(Kliq.Floresta).clickable(enabled = !out) { editing = ProdEditing.Sell(p) }.padding(horizontal = 14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(Icons.Filled.ShoppingBag, null, Modifier.size(14.dp), tint = Color.White)
                                Text(t("Vender"), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                            }
                            IconCircle(Icons.Filled.AddBox, t("Repor estoque de {name}", "name" to p.name), { editing = ProdEditing.Restock(p) }, size = 36.dp)
                            IconCircle(Icons.Filled.Edit, t("Editar {name}", "name" to p.name), { editing = ProdEditing.Edit(p) }, size = 36.dp)
                            IconCircle(Icons.Filled.Delete, t("Remover {name}", "name" to p.name), { remove(p) }, size = 36.dp)
                        }
                    }
                }
            }
        }

        // Vendas recentes
        KCard(Modifier.fillMaxWidth().enter(3)) {
            Row(Modifier.fillMaxWidth().padding(bottom = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                SectionTitle(t("Vendas recentes"), Icons.Filled.ShoppingBag)
                Text(t("últimos 60 dias"), fontSize = 12.sp, color = Kliq.Ardosia)
            }
            if (sales.isEmpty()) Muted(t("Nenhuma venda registrada ainda."), Modifier.fillMaxWidth().padding(vertical = 40.dp), align = TextAlign.Center)
            sales.take(40).forEachIndexed { i, s ->
                if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
                val d = dayParts(s.date)
                Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.width(44.dp).clip(RoundedCornerShape(12.dp)).background(Kliq.Nevoa).padding(vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(d.month.uppercase(I18n.locale), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = Kliq.Ardosia)
                        Text(d.num, fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    }
                    Column(Modifier.weight(1f)) {
                        Text(s.productName, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${s.quantity} × ${brl(s.unitPriceCents)}", fontSize = 12.sp, color = Kliq.Ardosia)
                    }
                    Text(brl(s.totalCents), fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Kliq.Floresta)
                    IconCircle(Icons.AutoMirrored.Filled.Undo, t("Desfazer venda de {name}", "name" to s.productName), { undo(s) }, size = 32.dp)
                }
            }
        }
    }

    ConfirmHost(confirm)
    val ed = editing
    KModal(
        ed != null,
        when (ed) {
            is ProdEditing.Sell -> t("Vender {name}", "name" to ed.item.name)
            is ProdEditing.Restock -> t("Repor {name}", "name" to ed.item.name)
            is ProdEditing.Edit -> if (ed.item != null) t("Editar produto") else t("Novo produto")
            null -> ""
        },
        { editing = null },
    ) {
        val done: () -> Unit = { editing = null; reload++ }
        when (ed) {
            is ProdEditing.Edit -> ProductForm(ed.item, done)
            is ProdEditing.Sell -> QuantityForm(ed.item, sell = true, done)
            is ProdEditing.Restock -> QuantityForm(ed.item, sell = false, done)
            null -> Unit
        }
    }
}

@Composable
private fun ProductForm(product: Product?, onSaved: () -> Unit) {
    var name by remember { mutableStateOf(product?.name ?: "") }
    var description by remember { mutableStateOf(product?.description ?: "") }
    var price by remember { mutableStateOf(product?.let { centsToInput(it.priceCents) } ?: "") }
    var stock by remember { mutableStateOf("${product?.stock ?: 0}") }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        val cents = parsePriceCents(price) ?: run { error = t("Informe um preço válido."); return }
        val qty = stock.toIntOrNull()
        if (qty == null || qty < 0) { error = t("O estoque precisa ser um número inteiro (0 ou mais)."); return }
        busy = true
        error = ""
        scope.launch {
            try {
                Api.call<JsonObject>(if (product != null) "/products/${product.id}" else "/products", if (product != null) "PUT" else "POST", buildJsonObject {
                    put("name", name.trim())
                    if (description.isNotBlank()) put("description", description.trim())
                    put("priceCents", cents)
                    put("stock", qty)
                })
                onSaved()
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível salvar."))
            } finally {
                busy = false
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        KField(name, { if (it.length <= 80) name = it }, label = t("Nome"), placeholder = t("Ex.: Pomada modeladora"))
        KField(description, { if (it.length <= 240) description = it }, label = t("Descrição"), labelSuffix = t("(opcional)"))
        KField(price, { price = it.filter { c -> c.isDigit() || c == ',' || c == '.' } }, label = t("Preço de venda (R$)"), placeholder = "45,00", keyboardType = KeyboardType.Decimal)
        KField(stock, { stock = it.filter(Char::isDigit) }, label = t("Quantidade em estoque"), keyboardType = KeyboardType.Number)
        if (error.isNotEmpty()) AlertBox(error)
        PrimaryButton(if (busy) t("Salvando…") else t("Salvar produto"), ::submit, Modifier.align(Alignment.End), icon = Icons.Filled.Check, busy = busy, enabled = name.trim().length >= 2 && price.isNotEmpty())
    }
}

@Composable
private fun QuantityForm(product: Product, sell: Boolean, onSaved: () -> Unit) {
    var qty by remember { mutableIntStateOf(1) }
    var date by remember { mutableStateOf(todayLocal()) }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val max = if (sell) product.stock else 100000

    fun submit() {
        busy = true
        error = ""
        scope.launch {
            try {
                Api.call<JsonObject>("/products/${product.id}/${if (sell) "sales" else "restock"}", "POST", buildJsonObject {
                    put("quantity", qty)
                    if (sell) put("date", date)
                })
                onSaved()
            } catch (e: Exception) {
                error = e.userMessage(t("Não foi possível registrar."))
            } finally {
                busy = false
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Kliq.Broto).padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(tr("{label} {n}", "label" to t("Em estoque agora:"), "n" to Bold("${product.stock}")), fontSize = 14.sp)
            Text(tr("{label} {n}", "label" to t("Preço:"), "n" to Bold(brl(product.priceCents))), fontSize = 14.sp)
        }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(t("Quantidade"), fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                IconCircle(Icons.Filled.Remove, t("Diminuir"), { qty = maxOf(1, qty - 1) })
                KField(
                    "$qty",
                    { v -> qty = (v.filter(Char::isDigit).toIntOrNull() ?: 1).coerceIn(1, maxOf(1, max)) },
                    Modifier.widthIn(max = 96.dp),
                    keyboardType = KeyboardType.Number,
                    textAlign = TextAlign.Center,
                )
                IconCircle(Icons.Filled.Add, t("Aumentar"), { qty = minOf(max, qty + 1) })
            }
        }
        if (sell) DateField(date, { date = it }, Modifier.fillMaxWidth(), t("Data da venda"), max = todayLocal())
        Box(Modifier.fillMaxWidth().height(1.dp).background(Kliq.Borda))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(if (sell) t("Total da venda") else t("Estoque depois da reposição"), fontSize = 14.sp, color = Kliq.Ardosia)
            Text(if (sell) brl(product.priceCents * qty) else "${product.stock + qty}", fontFamily = Sora, fontWeight = FontWeight.Bold, fontSize = 24.sp, color = Kliq.Floresta)
        }
        PrimaryButton(
            if (busy) t("Registrando…") else if (sell) t("Registrar venda") else t("Repor estoque"),
            ::submit,
            Modifier.fillMaxWidth(),
            icon = if (sell) Icons.Filled.ShoppingBag else Icons.Filled.AddBox,
            busy = busy,
            enabled = qty >= 1,
            spread = true,
        )
        if (error.isNotEmpty()) AlertBox(error)
    }
}
