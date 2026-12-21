package com.kliq.manager

import android.app.Application
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.kliq.manager.data.Push
import com.kliq.manager.data.Session
import com.kliq.manager.data.TokenStore
import com.kliq.manager.i18n.I18n
import com.kliq.manager.ui.admin.AdminShell
import com.kliq.manager.ui.auth.LoginScreen
import com.kliq.manager.ui.auth.RegisterScreen
import com.kliq.manager.ui.theme.Kliq
import com.kliq.manager.ui.theme.KliqTheme

class KliqApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        TokenStore.init(this)
        I18n.init(this)
        Push.init(this)
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        Push.handleIntent(intent)
        setContent {
            KliqTheme { KliqRoot() }
        }
    }

    /** Toque numa notificação com o app já aberto */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        Push.handleIntent(intent)
    }
}

/** Raiz: login/cadastro sem sessão; área do estabelecimento com sessão (rotas /admin do site) */
@Composable
fun KliqRoot() {
    var register by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { runCatching { Session.refresh() } }
    PushSetup()

    Box(Modifier.fillMaxSize().background(Kliq.Noite)) {
        when {
            Session.establishment != null || Session.loading -> AdminShell()
            register -> RegisterScreen(onLogin = { register = false })
            else -> LoginScreen(onRegister = { register = true })
        }
    }
}

/**
 * Depois do login (e a cada abertura, ou troca de idioma): pede a permissão de notificação no Android 13+
 * e registra este aparelho no backend para receber os novos agendamentos.
 */
@Composable
private fun PushSetup() {
    if (!Push.enabled) return
    val context = LocalContext.current
    val logged = Session.establishment != null
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(logged, I18n.lang) {
        if (!logged) return@LaunchedEffect
        Push.createChannel(context)
        if (Build.VERSION.SDK_INT >= 33 && !Push.hasPermission(context)) {
            ask.launch(android.Manifest.permission.POST_NOTIFICATIONS)
        }
        runCatching { Push.register() }
    }
}
