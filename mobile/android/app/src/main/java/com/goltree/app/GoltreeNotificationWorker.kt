package com.goltree.app

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Background WorkManager sync for Goltree live notifications.
 * Runs periodically even when the app is minimized or swiped away, using the
 * latest authenticated session cookie stored in [GoltreeNotificationStore].
 */
class GoltreeNotificationWorker(
    context: Context,
    workerParams: WorkerParameters
) : Worker(context, workerParams) {

    override fun doWork(): Result {
        syncUnreadNotifications(applicationContext)
        return Result.success()
    }

    companion object {
        private const val WORK_NAME = "goltree_live_notification_sync"
        private const val NOTIFICATIONS_ENDPOINT = "${BuildConfig.BASE_URL}/api/notifications?unreadOnly=1&limit=15"
        private const val MAX_BURST_PER_SYNC = 4

        fun schedule(context: Context) {
            try {
                val constraints = Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build()
                val request = PeriodicWorkRequestBuilder<GoltreeNotificationWorker>(
                    15,
                    TimeUnit.MINUTES
                )
                    .setConstraints(constraints)
                    .build()
                WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                    WORK_NAME,
                    ExistingPeriodicWorkPolicy.KEEP,
                    request
                )
            } catch (_: Exception) {
                // Never crash app startup if WorkManager is unavailable
            }
        }

        private data class ParsedNotif(
            val id: String,
            val title: String,
            val body: String,
            val url: String
        )

        fun syncUnreadNotifications(
            context: Context,
            cookieOverride: String? = null,
            userAgent: String? = null,
            onMissingPermission: ((id: String, title: String, body: String, url: String) -> Unit)? = null
        ) {
            val appCtx = context.applicationContext
            val cookie = if (!cookieOverride.isNullOrBlank() && GoltreeNotificationStore.hasActiveSession(cookieOverride)) {
                GoltreeNotificationStore.saveSessionCookie(appCtx, cookieOverride)
                cookieOverride.trim()
            } else {
                GoltreeNotificationStore.getSessionCookie(appCtx)
            }

            if (cookie.isBlank()) return

            var conn: HttpURLConnection? = null
            try {
                conn = (URL(NOTIFICATIONS_ENDPOINT).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 8000
                    useCaches = false
                    setRequestProperty("Cookie", cookie)
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Cache-Control", "no-store")
                    setRequestProperty(
                        "User-Agent",
                        userAgent?.takeIf { it.isNotBlank() }
                            ?: "GoltreeAndroid/${BuildConfig.VERSION_NAME} GoltreeApp/${BuildConfig.VERSION_NAME}"
                    )
                }

                val code = conn.responseCode
                if (code == HttpURLConnection.HTTP_UNAUTHORIZED || code == HttpURLConnection.HTTP_FORBIDDEN) {
                    if (cookieOverride.isNullOrBlank()) {
                        GoltreeNotificationStore.clearSessionCookie(appCtx)
                    }
                    return
                }
                if (code !in 200..299) return

                val responseText = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                    reader.readText()
                }
                if (responseText.isBlank()) return

                val json = JSONObject(responseText)
                val arr = json.optJSONArray("notifications") ?: return

                val wasSeeded = GoltreeNotificationStore.isSeeded(appCtx)
                val nowMs = System.currentTimeMillis()
                val toAlert = ArrayList<ParsedNotif>()

                // Iterate oldest -> newest so latest notification sits at the top of the shade
                for (i in (arr.length() - 1) downTo 0) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val id = obj.optString("id", "").trim()
                    if (id.isEmpty()) continue

                    val title = obj.optString("title", "Goltree").trim().ifEmpty { "Goltree" }
                    val body = obj.optString("body", "").trim()
                    if (body.isEmpty()) continue

                    val link = if (obj.isNull("link")) "" else obj.optString("link", "").trim()
                    val createdAt = if (obj.isNull("createdAt")) "" else obj.optString("createdAt", "").trim()

                    if (!GoltreeNotificationStore.markSeenIfNew(appCtx, id)) {
                        continue
                    }

                    if (!wasSeeded) {
                        val createdMs = GoltreeNotificationStore.parseIsoTimestampMs(createdAt)
                        val ageMs = if (createdMs != null) (nowMs - createdMs) else 0L
                        if (ageMs > GoltreeNotificationStore.FIRST_SYNC_GRACE_MS) {
                            // Silently mark pre-install backlog as seen without spamming the user
                            continue
                        }
                    }

                    val targetUrl = GoltreeNotificationStore.resolveNotificationUrl(link)
                    toAlert.add(ParsedNotif(id = id, title = title, body = body, url = targetUrl))
                }

                if (!wasSeeded) {
                    GoltreeNotificationStore.setSeeded(appCtx, true)
                }

                val burst = if (toAlert.size > MAX_BURST_PER_SYNC) {
                    toAlert.takeLast(MAX_BURST_PER_SYNC)
                } else {
                    toAlert
                }

                for (item in burst) {
                    if (NotificationHelper.hasPostPermission(appCtx)) {
                        NotificationHelper.show(
                            context = appCtx,
                            title = item.title,
                            body = item.body,
                            targetUrl = item.url,
                            notifId = item.id
                        )
                    } else if (onMissingPermission != null) {
                        onMissingPermission(item.id, item.title, item.body, item.url)
                    }
                }
            } catch (_: Exception) {
                // Network / JSON failure — retry cleanly on next cycle
            } finally {
                try {
                    conn?.disconnect()
                } catch (_: Exception) {
                }
            }
        }
    }
}
