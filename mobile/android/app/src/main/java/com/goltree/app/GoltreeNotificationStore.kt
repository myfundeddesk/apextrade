package com.goltree.app

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/**
 * Thread-safe notification preference & deduplication store shared across:
 * 1. WebView JS bridge (LiveNotificationBridge -> GoltreeNative.showNotification)
 * 2. Foreground 6-second native poller in MainActivity
 * 3. Background WorkManager sync in GoltreeNotificationWorker
 * 4. Firebase Cloud Messaging push receiver in GoltreeMessagingService
 */
object GoltreeNotificationStore {

    private const val PREFS_NAME = "goltree_notif_prefs"
    private const val KEY_SESSION_COOKIE = "session_cookie"
    private const val KEY_SEEN_IDS = "seen_ids_json"
    private const val KEY_IS_SEEDED = "is_seeded"
    private const val KEY_PROMPTED_NOTIF = "notif_permission_prompted"
    private const val KEY_PROMPTED_POST_LOGIN = "notif_post_login_prompted"
    private const val MAX_SEEN_IDS = 200
    const val FIRST_SYNC_GRACE_MS = 30_000L

    private val SESSION_REGEX = Regex("(?:^|;\\s*)apx_session=([^;\\s]+)")

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun hasActiveSession(cookie: String?): Boolean {
        if (cookie.isNullOrBlank()) return false
        return SESSION_REGEX.containsMatchIn(cookie)
    }

    @Synchronized
    fun saveSessionCookie(context: Context, cookie: String?) {
        val editor = prefs(context).edit()
        if (hasActiveSession(cookie)) {
            editor.putString(KEY_SESSION_COOKIE, cookie!!.trim())
        } else {
            editor.remove(KEY_SESSION_COOKIE)
        }
        editor.apply()
    }

    @Synchronized
    fun clearSessionCookie(context: Context) {
        prefs(context).edit().remove(KEY_SESSION_COOKIE).apply()
    }

    @Synchronized
    fun getSessionCookie(context: Context): String {
        val saved = prefs(context).getString(KEY_SESSION_COOKIE, "") ?: ""
        return if (hasActiveSession(saved)) saved else ""
    }

    /**
     * Marks [id] as seen and returns `true` ONLY the very first time this ID is encountered.
     * Persists a rolling FIFO queue of the most recent 200 notification IDs.
     */
    @Synchronized
    fun markSeenIfNew(context: Context, id: String): Boolean {
        val clean = id.trim()
        if (clean.isEmpty()) return false

        val p = prefs(context)
        val existingRaw = p.getString(KEY_SEEN_IDS, null)
        val queue = ArrayList<String>(MAX_SEEN_IDS + 4)

        if (!existingRaw.isNullOrBlank()) {
            try {
                val arr = JSONArray(existingRaw)
                for (i in 0 until arr.length()) {
                    val item = arr.optString(i, "").trim()
                    if (item.isNotEmpty()) {
                        if (item == clean) return false
                        queue.add(item)
                    }
                }
            } catch (_: Exception) {
                // Corrupt cache — start clean
            }
        }

        queue.add(clean)
        while (queue.size > MAX_SEEN_IDS) {
            queue.removeAt(0)
        }

        val out = JSONArray()
        for (item in queue) {
            out.put(item)
        }
        p.edit().putString(KEY_SEEN_IDS, out.toString()).apply()
        return true
    }

    @Synchronized
    fun isSeeded(context: Context): Boolean = prefs(context).getBoolean(KEY_IS_SEEDED, false)

    @Synchronized
    fun setSeeded(context: Context, seeded: Boolean) {
        prefs(context).edit().putBoolean(KEY_IS_SEEDED, seeded).apply()
    }

    @Synchronized
    fun hasPromptedNotifications(context: Context): Boolean =
        prefs(context).getBoolean(KEY_PROMPTED_NOTIF, false)

    @Synchronized
    fun setPromptedNotifications(context: Context, prompted: Boolean) {
        prefs(context).edit().putBoolean(KEY_PROMPTED_NOTIF, prompted).apply()
    }

    @Synchronized
    fun hasPromptedPostLoginNotifications(context: Context): Boolean =
        prefs(context).getBoolean(KEY_PROMPTED_POST_LOGIN, false)

    @Synchronized
    fun setPromptedPostLoginNotifications(context: Context, prompted: Boolean) {
        prefs(context).edit().putBoolean(KEY_PROMPTED_POST_LOGIN, prompted).apply()
    }

    fun resolveNotificationUrl(link: String?): String {
        val raw = link?.trim().orEmpty()
        if (raw.isEmpty() || raw.equals("null", ignoreCase = true)) {
            return "${BuildConfig.BASE_URL}/pa/trading/accounts"
        }
        if (raw.startsWith("https://", ignoreCase = true) || raw.startsWith("http://", ignoreCase = true)) {
            return try {
                val host = Uri.parse(raw).host?.lowercase().orEmpty()
                if (host == "goltree.com" || host.endsWith(".goltree.com")) {
                    raw
                } else {
                    "${BuildConfig.BASE_URL}/pa/trading/accounts"
                }
            } catch (_: Exception) {
                "${BuildConfig.BASE_URL}/pa/trading/accounts"
            }
        }
        val path = if (raw.startsWith("/")) raw else "/$raw"
        return if (path.equals("/webtrading", ignoreCase = true) ||
            path.startsWith("/webtrading?", ignoreCase = true) ||
            path.startsWith("/webtrading/", ignoreCase = true)
        ) {
            "${BuildConfig.TERMINAL_URL}$path"
        } else {
            "${BuildConfig.BASE_URL}$path"
        }
    }

    fun parseIsoTimestampMs(raw: String?): Long? {
        val s = raw?.trim().orEmpty()
        if (s.isEmpty()) return null
        val patterns = arrayOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ss.SSSZ",
            "yyyy-MM-dd'T'HH:mm:ssZ"
        )
        // Normalize "+00:00" suffix to "+0000" for API 24 SimpleDateFormat compatibility
        val normalized = s.replace(Regex("([+-]\\d{2}):(\\d{2})$"), "$1$2")
        for (pattern in patterns) {
            try {
                val sdf = SimpleDateFormat(pattern, Locale.US)
                sdf.timeZone = TimeZone.getTimeZone("UTC")
                val parsed = sdf.parse(normalized)
                if (parsed != null) return parsed.time
            } catch (_: Exception) {
            }
        }
        return null
    }
}
