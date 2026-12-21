package com.kliq.manager.ui.admin

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.data.Billing
import com.kliq.manager.data.Feature
import com.kliq.manager.data.Session
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.brand.BrandIntro
import com.kliq.manager.ui.brand.KliqLogo
import com.kliq.manager.ui.components.Avatar
import com.kliq.manager.ui.components.Enter
import com.kliq.manager.ui.components.LanguageSwitcher
import com.kliq.manager.ui.components.LocalPageReady
import com.kliq.manager.ui.components.Spinner
import com.kliq.manager.ui.components.enter
import com.kliq.manager.ui.components.kliqBackground
import com.kliq.manager.ui.screens.AgendaScreen
import com.kliq.manager.ui.screens.HoursScreen
import com.kliq.manager.ui.screens.ProductsScreen
import com.kliq.manager.ui.screens.ProfileScreen
import com.kliq.manager.ui.screens.ResultsScreen
import com.kliq.manager.ui.screens.SettingsScreen
import com.kliq.manager.ui.screens.SubscriptionScreen
import com.kliq.manager.ui.screens.TeamScreen
import com.kliq.manager.ui.screens.TeamSeatsScreen
import com.kliq.manager.ui.theme.Kliq
import kotlinx.coroutines.delay

/** Telas da área logada (as rotas /admin/... do site) */
enum class Section(val label: String, val icon: ImageVector, val feature: Feature? = null, val adminOnly: Boolean = false, val proOnly: Boolean = false) {
    AGENDA("Agenda", Icons.Filled.CalendarMonth, Feature.AGENDA),
    EQUIPE("Equipe e serviços", Icons.Filled.Groups, Feature.EQUIPE, adminOnly = true),
    PRODUTOS("Produtos", Icons.Filled.Inventory2, Feature.PRODUTOS, adminOnly = true),
    RESULTADOS("Resultados", Icons.Filled.BarChart, Feature.RESULTADOS, adminOnly = true),
    FUNCIONAMENTO("Funcionamento", Icons.Filled.Schedule, Feature.FUNCIONAMENTO),
    ESTABELECIMENTO("Estabelecimento", Icons.Filled.Storefront, Feature.ESTABELECIMENTO),
    PERFIL("Meu perfil", Icons.Filled.Person, proOnly = true),
    ASSINATURA("Assinatura", Icons.Filled.CreditCard, adminOnly = true),
    /** Compra de vagas extras na equipe: fora do menu, aberta pela Equipe ou pela Assinatura */
    VAGAS("Aumente sua equipe", Icons.Filled.PersonAdd, adminOnly = true),
}

/** Menu do admin e do profissional, na mesma ordem do site */
private val ADMIN_NAV = listOf(Section.AGENDA, Section.EQUIPE, Section.PRODUTOS, Section.RESULTADOS, Section.FUNCIONAMENTO, Section.ESTABELECIMENTO, Section.ASSINATURA)
private val PRO_NAV = listOf(Section.AGENDA, Section.FUNCIONAMENTO, Section.ESTABELECIMENTO, Section.PERFIL)

private fun onboardingKey(role: String, id: String) = "kliq.onboarding.$role.$id"

@Composable
fun AdminShell() {
    val context = LocalContext.current
    val me = Session.me
    val est = Session.establishment
    val pro = Session.professional
    val nav = if (pro != null) PRO_NAV else ADMIN_NAV

    var showIntro by remember { mutableStateOf(!Session.introSeen) }
    // A tela só anima depois que a cortina da abertura começa a subir
    var ready by remember { mutableStateOf(Session.introSeen) }
    var menuOpen by rememberSaveable { mutableStateOf(false) }
    var tourOpen by remember { mutableStateOf(false) }
    var section by rememberSaveable { mutableStateOf(Section.AGENDA) }
    // De onde se abriu a compra de vagas (o voltar do Android retorna para lá)
    var seatsFrom by rememberSaveable { mutableStateOf(Section.ASSINATURA) }

    val role = if (pro != null) "professional" else "admin"
    val userId = pro?.id ?: est?.id
    val prefs = remember { context.getSharedPreferences("kliq", Context.MODE_PRIVATE) }

    // Status da assinatura: só para saber o que o plano libera (quando o bloqueio estiver ligado)
    LaunchedEffect(me?.isAdmin) { if (me?.isAdmin == true && Billing.enforced) runCatching { Billing.refresh() } }

    // Primeiro acesso: tutorial depois da abertura da marca
    LaunchedEffect(ready, me, userId) {
        if (!ready || me == null || userId == null || prefs.getBoolean(onboardingKey(role, userId), false)) return@LaunchedEffect
        delay(700)
        tourOpen = true
    }

    /** Sem plano para a tela, o admin vai para a Assinatura; profissional volta para a agenda */
    fun go(target: Section) {
        val allowed = when {
            target.adminOnly && pro != null -> Section.AGENDA
            target.proOnly && pro == null -> Section.AGENDA
            pro == null && target.feature != null && !Billing.can(target.feature) -> Section.ASSINATURA
            else -> target
        }
        if (allowed == Section.VAGAS && section != Section.VAGAS) seatsFrom = section
        if (allowed != Section.VAGAS) Billing.renewPackId = null
        section = allowed
        menuOpen = false
    }

    BackHandler(enabled = menuOpen) { menuOpen = false }
    BackHandler(enabled = !menuOpen && section != Section.AGENDA) { go(if (section == Section.VAGAS) seatsFrom else Section.AGENDA) }
    // Toque numa notificação de agendamento: vai para a agenda (que abre o dia)
    LaunchedEffect(com.kliq.manager.data.Push.openDate) {
        if (com.kliq.manager.data.Push.openDate != null) { section = Section.AGENDA; menuOpen = false }
    }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().kliqBackground()) {
            // Barra superior
            Row(
                Modifier.fillMaxWidth().background(Kliq.Noite).windowInsetsPadding(WindowInsets.statusBars).height(68.dp).padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                KliqLogo(height = 30.dp)
                RoundButton(Icons.Filled.Menu, t("Abrir menu")) { menuOpen = true }
            }

            if (Session.loading || est == null || me == null) {
                Box(Modifier.fillMaxWidth().padding(16.dp, 32.dp)) { Spinner() }
            } else {
                CompositionLocalProvider(LocalPageReady provides ready) {
                    AnimatedContent(section, transitionSpec = { fadeIn(tween(200)) togetherWith fadeOut(tween(120)) }, label = "section") { s ->
                        // key = tela: cada troca refaz a animação de entrada
                        key(s) { SectionContent(s, onNavigate = ::go) }
                    }
                }
            }
        }

        // Menu em tela cheia (celular)
        AnimatedVisibility(
            menuOpen,
            enter = fadeIn(tween(200)) + slideInVertically(tween(260)) { -it / 30 },
            exit = fadeOut(tween(160)) + slideOutVertically(tween(160)) { -it / 30 },
        ) {
            MenuPanel(
                nav = nav,
                current = if (section == Section.VAGAS) Section.ASSINATURA else section,
                onPick = ::go,
                onClose = { menuOpen = false },
                onHelp = { menuOpen = false; tourOpen = true },
            )
        }

        if (tourOpen && !showIntro) {
            Onboarding(role = role, onClose = {
                if (userId != null) prefs.edit().putBoolean(onboardingKey(role, userId), true).apply()
                tourOpen = false
            })
        }

        if (showIntro) {
            BrandIntro(
                product = "manager",
                onReveal = { ready = true },
                onDone = {
                    Session.introSeen = true
                    showIntro = false
                },
            )
        }
    }
}

@Composable
private fun SectionContent(s: Section, onNavigate: (Section) -> Unit) {
    val scroll = rememberScrollState()
    Column(
        Modifier.fillMaxSize().verticalScroll(scroll).windowInsetsPadding(WindowInsets.navigationBars).padding(start = 16.dp, end = 16.dp, top = 32.dp, bottom = 64.dp),
        verticalArrangement = Arrangement.spacedBy(28.dp),
    ) {
        when (s) {
            Section.AGENDA -> AgendaScreen(onNavigate)
            Section.EQUIPE -> TeamScreen(onNavigate)
            Section.PRODUTOS -> ProductsScreen()
            Section.RESULTADOS -> ResultsScreen()
            Section.FUNCIONAMENTO -> HoursScreen()
            Section.ESTABELECIMENTO -> SettingsScreen()
            Section.PERFIL -> ProfileScreen()
            Section.ASSINATURA -> SubscriptionScreen(onNavigate, scroll) { packId -> onNavigate(Section.VAGAS); Billing.renewPackId = packId }
            Section.VAGAS -> TeamSeatsScreen(onNavigate, scroll)
        }
    }
}

@Composable
private fun RoundButton(icon: ImageVector, label: String, onClick: () -> Unit) {
    Box(
        Modifier.size(44.dp).clip(CircleShape).border(1.dp, Kliq.BordaEscura, CircleShape).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Icon(icon, label, Modifier.size(20.dp), tint = Color.White) }
}

@Composable
private fun MenuPanel(nav: List<Section>, current: Section, onPick: (Section) -> Unit, onClose: () -> Unit, onHelp: () -> Unit) {
    val est = Session.establishment
    val pro = Session.professional
    Column(
        Modifier.fillMaxSize().background(Kliq.Noite).windowInsetsPadding(WindowInsets.statusBars).windowInsetsPadding(WindowInsets.navigationBars)
            .clickable(enabled = false) {}.padding(horizontal = 16.dp),
    ) {
        Row(Modifier.fillMaxWidth().height(68.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            KliqLogo(height = 30.dp)
            RoundButton(Icons.Filled.Close, t("Fechar menu"), onClose)
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(top = 32.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            nav.forEachIndexed { i, item ->
                val active = item == current
                Row(
                    Modifier
                        .fillMaxWidth()
                        .enter(i, kind = Enter.Left, durationMs = 550, baseDelayMs = 0)
                        .heightIn(min = 44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (active) Kliq.Musgo else Color.Transparent)
                        .clickable { onPick(item) }
                        .padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Icon(item.icon, null, Modifier.size(18.dp), tint = if (active) Kliq.Lima else Kliq.SalviaClara)
                    val label = if (item == Section.AGENDA && pro != null) "Minha agenda" else item.label
                    Text(t(label), Modifier.weight(1f), fontSize = 15.sp, fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium, color = if (active) Color.White else Kliq.SalviaClara)
                    // Tela fora do plano da conta (só quando a cobrança estiver ligada)
                    if (pro == null && item.feature != null && !Billing.can(item.feature)) Icon(Icons.Filled.Lock, t("Disponível em outro plano"), Modifier.size(14.dp), tint = Kliq.Salvia)
                }
            }
        }
        Column(Modifier.padding(top = 24.dp, bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                Modifier.fillMaxWidth().heightIn(min = 44.dp).clip(RoundedCornerShape(12.dp)).border(1.dp, Kliq.BordaEscura, RoundedCornerShape(12.dp)).clickable(onClick = onHelp).padding(horizontal = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(Icons.AutoMirrored.Filled.HelpOutline, null, Modifier.size(18.dp), tint = Kliq.SalviaClara)
                Text(t("Ver tutorial"), color = Kliq.SalviaClara, fontSize = 14.sp, fontWeight = FontWeight.Medium)
            }
            LanguageSwitcher(dark = true)
            if (est != null) {
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).border(1.dp, Kliq.BordaEscura, RoundedCornerShape(16.dp)).padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Avatar(pro?.name ?: est.name, dark = true)
                    Column(Modifier.weight(1f)) {
                        Text(pro?.name ?: est.name, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(if (pro != null) "${t("Profissional")} · ${est.name}" else est.email, color = Kliq.SalviaClara, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Box(Modifier.size(40.dp).clip(CircleShape).clickable { Session.logout(manual = true) }, contentAlignment = Alignment.Center) {
                        Icon(Icons.AutoMirrored.Filled.Logout, t("Sair"), Modifier.size(18.dp), tint = Kliq.SalviaClara)
                    }
                }
            }
            Spacer(Modifier.height(0.dp))
        }
    }
}
