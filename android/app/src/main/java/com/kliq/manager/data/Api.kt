package com.kliq.manager.data

import android.content.Context
import com.kliq.manager.BuildConfig
import com.kliq.manager.i18n.t
import com.kliq.manager.i18n.translateServer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.serializer
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

class ApiError(val status: Int, message: String) : Exception(message)

/** Token de acesso guardado no aparelho (equivale ao localStorage `kliq.token` do site) */
object TokenStore {
    private const val KEY = "kliq.token"
    private var prefs: android.content.SharedPreferences? = null

    fun init(context: Context) {
        prefs = context.getSharedPreferences("kliq", Context.MODE_PRIVATE)
    }

    fun get(): String? = prefs?.getString(KEY, null)
    fun set(token: String) = prefs?.edit()?.putString(KEY, token)?.apply()
    fun clear() = prefs?.edit()?.remove(KEY)?.apply()
}

/** Cliente HTTP da API do kliq manager — mesmo contrato do frontend (lib/api.ts) */
object Api {
    val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        encodeDefaults = true
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    private val JSON_TYPE = "application/json".toMediaType()

    /** Chamado quando o servidor recusa o token (sessão encerrada em outro aparelho, senha trocada…) */
    var onUnauthorized: (() -> Unit)? = null

    suspend fun raw(path: String, method: String = "GET", body: String? = null, auth: String? = TokenStore.get()): String? = withContext(Dispatchers.IO) {
        val token = auth
        val builder = Request.Builder().url(BuildConfig.API_URL.trimEnd('/') + path)
        if (token != null) builder.header("Authorization", "Bearer $token")
        val reqBody = when {
            body != null -> body.toRequestBody(JSON_TYPE)
            method == "GET" || method == "DELETE" -> null
            else -> ByteArray(0).toRequestBody(null)
        }
        builder.method(method, reqBody)

        val res = try {
            client.newCall(builder.build()).execute()
        } catch (e: IOException) {
            throw ApiError(0, t("Sem conexão com a internet. Confira o sinal e tente de novo."))
        }
        res.use {
            val text = it.body?.string().orEmpty()
            if (it.code == 401 && token != null) withContext(Dispatchers.Main) { onUnauthorized?.invoke() }
            if (!it.isSuccessful) {
                var msg = t("Algo deu errado. Tente novamente.")
                runCatching {
                    val el = json.decodeFromString(ErrorBody.serializer(), text).message
                    val raw = when (el) {
                        is JsonArray -> (el.firstOrNull() as? JsonPrimitive)?.content
                        is JsonPrimitive -> el.content
                        else -> null
                    }
                    if (!raw.isNullOrBlank()) msg = translateServer(raw)
                }
                throw ApiError(it.code, msg)
            }
            if (it.code == 204 || text.isBlank()) null else text
        }
    }

    suspend fun <T> request(path: String, serializer: KSerializer<T>, method: String = "GET", body: String? = null): T {
        val text = raw(path, method, body) ?: throw ApiError(500, t("Algo deu errado. Tente novamente."))
        return json.decodeFromString(serializer, text)
    }

    suspend inline fun <reified T> get(path: String): T = request(path, serializer<T>())

    suspend inline fun <reified T, reified B> send(path: String, method: String, body: B): T =
        request(path, serializer<T>(), method, json.encodeToString(serializer<B>(), body))

    /** Chamada sem resposta útil (ou cuja resposta não importa) */
    suspend inline fun <reified B> call(path: String, method: String, body: B) {
        raw(path, method, json.encodeToString(serializer<B>(), body))
    }

    suspend fun call(path: String, method: String) {
        raw(path, method, null)
    }
}

/** Mensagem de erro pronta para mostrar na tela */
fun Throwable.userMessage(fallback: String = t("Algo deu errado. Tente novamente.")): String = message?.takeIf { it.isNotBlank() } ?: fallback
