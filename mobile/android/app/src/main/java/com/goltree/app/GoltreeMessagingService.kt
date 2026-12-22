package com.goltree.app

import android.content.Context
import android.os.Build
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class GoltreeMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val prefs = getSharedPreferences("goltree_prefs", Context.MODE_PRIVATE)
        prefs.edit().putString("fcm_token", token).apply()

        val deviceId = prefs.getString("device_id", "") ?: ""
        if (deviceId.isNotBlank()) {
            pushTokenDirect(deviceId, token)
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val data = message.data
        val title = message.notification?.title ?: data["title"] ?: "Goltree"
        val body = message.notification?.body ?: data["body"] ?: return
        val targetUrl = data["url"] ?: data["link"] ?: "/pa/trading/accounts"
        val notifId = (data["id"] ?: data["notificationId"] ?: message.messageId ?: "").trim()

        if (notifId.isNotEmpty() && !GoltreeNotificationStore.markSeenIfNew(this, notifId)) {
            return
        }
        NotificationHelper.show(this, title, body, targetUrl, notifId)
    }

    private fun pushTokenDirect(deviceId: String, token: String) {
        Thread {
            try {
                val payload = JSONObject().apply {
                    put("deviceId", deviceId)
                    put("fcmToken", token)
                    put("platform", "android")
                    put("appVersion", BuildConfig.VERSION_NAME)
                    put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
                    put("osVersion", Build.VERSION.RELEASE ?: "")
                }.toString()

                val conn = (URL("${BuildConfig.BASE_URL}/api/mobile/register-device").openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 8000
                    readTimeout = 8000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                }
                conn.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                conn.responseCode
                conn.disconnect()
            } catch (_: Exception) {
            }
        }.start()
    }
}
