package com.kliq.manager.data

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.kliq.manager.BuildConfig
import com.kliq.manager.i18n.I18n
import com.kliq.manager.i18n.t
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.Serializable
import java.net.URLEncoder

/**
 * Push de novo agendamento e de cancelamento pelo cliente (Firebase Cloud Messaging).
 * O app registra o aparelho no backend depois do login; o backend manda o push quando o cliente agenda pelo site.
 */
object Push {
    const val CHANNEL = "appointments"
    const val EXTRA_DATE = "date"
    const val EXTRA_TYPE = "type"

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var ready = false

    /** Dia a abrir na agenda (veio de um toque na notificação) */
    var openDate by mutableStateOf<String?>(null)

    /** Sobe a cada push recebido com o app aberto: a agenda recarrega */
    var tick by mutableIntStateOf(0)

    val enabled get() = BuildConfig.FIREBASE_APP_ID.isNotBlank() && BuildConfig.FIREBASE_API_KEY.isNotBlank()

    /** Sem google-services.json: o Firebase é iniciado com os identificadores do gradle.properties */
    fun init(context: Context) {
        if (!enabled || ready) return
        if (FirebaseApp.getApps(context).isEmpty()) {
            FirebaseApp.initializeApp(
                context,
                FirebaseOptions.Builder()
                    .setProjectId(BuildConfig.FIREBASE_PROJECT_ID)
                    .setGcmSenderId(BuildConfig.FIREBASE_SENDER_ID)
                    .setApplicationId(BuildConfig.FIREBASE_APP_ID)
                    .setApiKey(BuildConfig.FIREBASE_API_KEY)
                    .build(),
            )
        }
        ready = true
        createChannel(context)
    }

    /** Canal com o nome no idioma do app (o Android mostra nas configurações de notificação) */
    fun createChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, t("Agendamentos"), NotificationManager.IMPORTANCE_HIGH).apply {
                description = t("Novos agendamentos e cancelamentos feitos pelos clientes.")
            },
        )
    }

    fun hasPermission(context: Context) =
        Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    @Serializable
    private data class DeviceBody(val token: String, val platform: String = "android", val lang: String)

    /** Registra (ou atualiza o idioma de) este aparelho para o login atual */
    suspend fun register(token: String? = null) {
        if (!ready || TokenStore.get() == null) return
        val fcm = token ?: FirebaseMessaging.getInstance().token.await()
        Api.call("/me/devices", "PUT", DeviceBody(fcm, lang = I18n.lang.short.lowercase()))
    }

    /** Token novo do Firebase (reinstalação, limpeza de dados…): avisa o backend se houver login */
    fun onNewToken(token: String) {
        scope.launch { runCatching { register(token) } }
    }

    /** No logout: tira este aparelho da conta que está saindo (com o token dela, já que a sessão é limpa logo depois) */
    fun forget(auth: String?) {
        if (!ready || auth == null) return
        scope.launch {
            runCatching {
                val fcm = FirebaseMessaging.getInstance().token.await()
                Api.raw("/me/devices/" + URLEncoder.encode(fcm, "UTF-8"), "DELETE", auth = auth)
            }
        }
    }

    /** Toque na notificação: abre a agenda no dia do agendamento */
    fun handleIntent(intent: Intent?) {
        val date = intent?.getStringExtra(EXTRA_DATE) ?: return
        if (Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(date)) openDate = date
        intent.removeExtra(EXTRA_DATE)
    }
}
