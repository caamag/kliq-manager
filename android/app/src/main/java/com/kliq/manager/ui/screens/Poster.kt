package com.kliq.manager.ui.screens

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.kliq.manager.BuildConfig
import com.kliq.manager.data.Establishment
import com.kliq.manager.i18n.t
import java.io.File

/** Link público da página de agendamento (fica no site) */
fun publicUrl(est: Establishment) = "${BuildConfig.WEB_URL.trimEnd('/')}/b/${est.slug}"

private const val NOITE = 0xFF031C04.toInt()
private const val FLORESTA = 0xFF195609.toInt()
private const val ARDOSIA = 0xFF435559.toInt()

/** QR code como bitmap (escuro = noite, claro = branco), igual ao do site */
fun qrBitmap(text: String, size: Int, margin: Int = 1): Bitmap {
    val matrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, size, size, mapOf(EncodeHintType.MARGIN to margin, EncodeHintType.CHARACTER_SET to "UTF-8"))
    val w = matrix.width
    val h = matrix.height
    val pixels = IntArray(w * h) { i -> if (matrix[i % w, i / w]) NOITE else -1 }
    return Bitmap.createBitmap(pixels, w, h, Bitmap.Config.ARGB_8888)
}

/** Símbolo da Kliq (versão para fundo escuro), mesmo desenho do PDF do site */
private fun drawSymbol(c: Canvas, x: Float, y: Float, size: Float) {
    val k = size / 100f
    val pieces = listOf(
        Triple(0xFFB2E32A.toInt(), floatArrayOf(18f, 18f), floatArrayOf(50f, 18f)),
        Triple(0xFF87C53A.toInt(), floatArrayOf(82f, 18f), floatArrayOf(82f, 50f)),
        Triple(0xFF4E9A3A.toInt(), floatArrayOf(82f, 82f), floatArrayOf(50f, 82f)),
        Triple(0xFF8FA5A5.toInt(), floatArrayOf(18f, 82f), floatArrayOf(18f, 50f)),
    )
    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND; strokeWidth = 15 * k }
    for ((color, a, b) in pieces) {
        p.color = color
        p.style = Paint.Style.STROKE
        c.drawLine(x + a[0] * k, y + a[1] * k, x + b[0] * k, y + b[1] * k, p)
        p.style = Paint.Style.FILL
        c.drawCircle(x + a[0] * k, y + a[1] * k, 12 * k, p)
        c.drawCircle(x + b[0] * k, y + b[1] * k, 12 * k, p)
    }
    p.color = -1
    c.drawCircle(x + 50 * k, y + 50 * k, 12 * k, p)
}

/**
 * Cartaz A4 com QR code (mesmo layout de downloadQrPoster no site).
 * Gera o PDF no cache e abre o compartilhamento do Android (salvar, imprimir, WhatsApp…).
 */
fun shareQrPoster(context: Context, name: String, url: String) {
    val mm = 72f / 25.4f // o site desenha em mm; o PDF do Android usa pontos
    val w = 210f
    val h = 297f
    val doc = PdfDocument()
    val page = doc.startPage(PdfDocument.PageInfo.Builder((w * mm).toInt(), (h * mm).toInt(), 1).create())
    val c = page.canvas
    c.scale(mm, mm)

    val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    fill.color = 0xFFF6F8F4.toInt()
    c.drawRect(0f, 0f, w, h, fill)

    // Cabeçalho noite com o logo
    fill.color = NOITE
    c.drawRect(0f, 0f, w, 34f, fill)
    drawSymbol(c, 18f, 9f, 16f)
    val text = TextPaint(Paint.ANTI_ALIAS_FLAG)
    val bold = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    val regular = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
    fun pt(size: Float) = size * 0.3528f // tamanho de fonte (pt) em mm
    text.typeface = bold; text.textSize = pt(20f); text.color = -1
    c.drawText("kliq", 39f, 21f, text)
    text.typeface = regular; text.color = 0xFF8FA5A5.toInt()
    c.drawText("manager", 55f, 21f, text)

    fun centered(s: String, y: Float, size: Float, color: Int, face: Typeface) {
        text.typeface = face; text.textSize = pt(size); text.color = color; text.textAlign = Paint.Align.CENTER
        c.drawText(s, w / 2, y, text)
        text.textAlign = Paint.Align.LEFT
    }
    centered(t("AGENDAMENTO ONLINE"), 60f, 11f, FLORESTA, bold)

    // Nome do estabelecimento: quebra em linhas se não couber
    text.typeface = bold; text.textSize = pt(30f); text.color = NOITE
    val title = StaticLayout.Builder.obtain(name, 0, name.length, text, (w - 30f).toInt())
        .setAlignment(Layout.Alignment.ALIGN_CENTER).setMaxLines(2).build()
    c.save()
    c.translate(15f, 75f + text.fontMetrics.ascent)
    title.draw(c)
    c.restore()

    centered(t("Aponte a câmera do celular e reserve o seu horário."), 88f, 14f, ARDOSIA, regular)

    // QR code numa moldura branca arredondada
    val size = 110f
    val qx = (w - size) / 2
    fill.color = -1
    c.drawRoundRect(RectF(qx - 10, 100f, qx + size + 10, 100f + size + 20), 8f, 8f, fill)
    val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = .4f; color = 0xFFE3EAE0.toInt() }
    c.drawRoundRect(RectF(qx - 10, 100f, qx + size + 10, 100f + size + 20), 8f, 8f, stroke)
    val qr = qrBitmap(url, 800)
    c.drawBitmap(qr, null, RectF(qx, 110f, qx + size, 110f + size), Paint().apply { isFilterBitmap = false })

    centered(url, 245f, 12f, FLORESTA, bold)
    centered(t("Agendamentos por kliq manager"), h - 14f, 9f, ARDOSIA, regular)

    doc.finishPage(page)
    val dir = File(context.cacheDir, "pdf").apply { mkdirs() }
    val file = File(dir, "${t("qrcode-agendamento")}.pdf")
    file.outputStream().use { doc.writeTo(it) }
    doc.close()

    val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "application/pdf"
        putExtra(Intent.EXTRA_STREAM, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(send, t("Compartilhar cartaz")))
}
