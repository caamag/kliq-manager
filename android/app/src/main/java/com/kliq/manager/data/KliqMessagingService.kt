package com.kliq.manager.data

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.kliq.manager.MainActivity
import com.kliq.manager.R

/**
 * Recebe os pushes do Firebase. Com o app fechado, o próprio Android mostra a notificação
 * (canal, ícone e cor vêm do manifesto e da mensagem); com o app aberto, ela é montada aqui.
 */
class KliqMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) = Push.onNewToken(token)

    override fun onMessageReceived(message: RemoteMessage) {
        val n = message.notification ?: return
        val date = message.data[Push.EXTRA_DATE]
        val open = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            message.data.forEach { (k, v) -> putExtra(k, v) }
        }
        val id = (message.data["appointmentId"] ?: message.messageId ?: "kliq").hashCode()
        val pending = PendingIntent.getActivity(this, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        Push.createChannel(this)
        val notification = NotificationCompat.Builder(this, Push.CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ContextCompat.getColor(this, R.color.floresta))
            .setContentTitle(n.title)
            .setContentText(n.body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(n.body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()
        getSystemService(NotificationManager::class.java).notify(id, notification)
        // A agenda aberta recarrega sozinha
        if (date != null) Push.tick++
    }
}
