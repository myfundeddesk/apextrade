package com.goltree.app

import android.Manifest
import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Message
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.view.animation.AccelerateDecelerateInterpolator
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.widget.ImageViewCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity() {

    private companion object {
        const val PREFS_NAME = "goltree_prefs"
        const val PREF_THEME = "gt_theme"
        const val THEME_DARK = "dark"
        const val THEME_LIGHT = "light"
        const val COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 365

        const val REQ_NOTIFICATIONS = 1001
        const val REQ_STORAGE_SNAPSHOT = 1002
        const val REQ_WEB_MEDIA = 1003
        const val REQ_FILE_CHOOSER = 1004
    }

    private enum class NavTab(val url: String) {
        DASHBOARD("${BuildConfig.BASE_URL}/pa/trading/accounts"),
        CHART("${BuildConfig.TERMINAL_URL}/"),
        MARKETS("${BuildConfig.BASE_URL}/pa/insights/signals"),
        WALLET("${BuildConfig.BASE_URL}/pa/payments/deposit"),
        ACCOUNT("${BuildConfig.BASE_URL}/pa/settings/security"),
    }

    private data class TabViews(
        val container: LinearLayout,
        val icon: ImageView,
        val label: TextView
    )

    private data class PendingNotification(
        val id: String,
        val title: String,
        val body: String,
        val url: String
    )

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var splashOverlay: View
    private lateinit var splashTitle: TextView
    private lateinit var splashTagline: TextView
    private lateinit var candleCols: List<View>
    private lateinit var goldCandleBodies: List<View>
    private lateinit var goldCandleWicks: List<View>
    private lateinit var offlineOverlay: View
    private lateinit var offlineTitle: TextView
    private lateinit var offlineBody: TextView
    private lateinit var retryButton: Button
    private lateinit var bottomNavContainer: FrameLayout
    private lateinit var bottomNavPill: LinearLayout
    private lateinit var tabViewsMap: Map<NavTab, TabViews>

    private val splashAnimators = mutableListOf<ObjectAnimator>()

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var pendingWebPermissionRequest: PermissionRequest? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingFileChooserIntent: Intent? = null
    private var pendingSnapshot: Pair<String, String>? = null
    private var pendingNotification: PendingNotification? = null

    private var activeTab: NavTab = NavTab.DASHBOARD
    private var currentTheme: String = THEME_DARK
    private var isImeVisible: Boolean = false
    private var isNavHiddenRoute: Boolean = false
    private var lastBackPressMs: Long = 0L
    private var cachedFcmToken: String = ""
    private var deviceId: String = ""
    private var lastSyncMs: Long = 0L
    private var effectiveUserAgent: String = ""

    private val notifExecutor = Executors.newSingleThreadScheduledExecutor()
    private var notifPollFuture: ScheduledFuture<*>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val data = result.data!!
            when {
                data.clipData != null -> Array(data.clipData!!.itemCount) { i -> data.clipData!!.getItemAt(i).uri }
                data.data != null -> arrayOf(data.data!!)
                else -> null
            }
        } else {
            null
        }
        filePathCallback?.onReceiveValue(uris)
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        rootContainer = findViewById(R.id.rootContainer)
        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        progressBar = findViewById(R.id.progressBar)
        splashOverlay = findViewById(R.id.splashOverlay)
        splashTitle = findViewById(R.id.splashTitle)
        splashTagline = findViewById(R.id.splashTagline)
        candleCols = listOf(
            findViewById(R.id.candleCol1),
            findViewById(R.id.candleCol2),
            findViewById(R.id.candleCol3),
            findViewById(R.id.candleCol4)
        )
        goldCandleBodies = listOf(
            findViewById(R.id.candleBody1),
            findViewById(R.id.candleBody3)
        )
        goldCandleWicks = listOf(
            findViewById(R.id.candleWick1),
            findViewById(R.id.candleWick3)
        )
        offlineOverlay = findViewById(R.id.offlineOverlay)
        offlineTitle = findViewById(R.id.offlineTitle)
        offlineBody = findViewById(R.id.offlineBody)
        retryButton = findViewById(R.id.retryButton)
        bottomNavContainer = findViewById(R.id.bottomNavContainer)
        bottomNavPill = findViewById(R.id.bottomNavPill)

        currentTheme = resolveInitialTheme()

        setupBottomNav()
        applySafeInsets()
        applyThemeChrome(currentTheme)
        startSplashAnimation()
        syncThemeCookie(currentTheme)
        NotificationHelper.ensureChannel(this)
        GoltreeNotificationWorker.schedule(this)
        requestInitialNotificationPermissionOnce()
        initFcmIfConfigured()

        retryButton.setOnClickListener {
            offlineOverlay.visibility = View.GONE
            webView.reload()
        }

        swipeRefresh.setOnRefreshListener { webView.reload() }

        configureWebView()
        applyThemeChrome(currentTheme)
        setupBackNavigation()

        val startUrl = extractStartUrl(intent) ?: NavTab.DASHBOARD.url
        syncUiForUrl(startUrl)
        webView.loadUrl(startUrl)
    }

    private fun startSplashAnimation() {
        stopSplashAnimation()
        val interpolator = AccelerateDecelerateInterpolator()
        candleCols.forEachIndexed { index, view ->
            view.post {
                view.pivotX = view.width * 0.5f
                view.pivotY = view.height.toFloat()
            }
            val scaleY = PropertyValuesHolder.ofFloat(View.SCALE_Y, 0.42f, 1.0f)
            val alpha = PropertyValuesHolder.ofFloat(View.ALPHA, 0.52f, 1.0f)
            val anim = ObjectAnimator.ofPropertyValuesHolder(view, scaleY, alpha).apply {
                duration = 620L
                startDelay = index * 130L
                repeatCount = ValueAnimator.INFINITE
                repeatMode = ValueAnimator.REVERSE
                this.interpolator = interpolator
            }
            anim.start()
            splashAnimators.add(anim)
        }
    }

    private fun stopSplashAnimation() {
        for (anim in splashAnimators) {
            anim.cancel()
        }
        splashAnimators.clear()
    }

    private fun hideSplashOverlay(animate: Boolean) {
        if (splashOverlay.visibility != View.VISIBLE) return
        if (animate) {
            splashOverlay.animate().alpha(0f).setDuration(220).withEndAction {
                stopSplashAnimation()
                splashOverlay.visibility = View.GONE
            }.start()
        } else {
            stopSplashAnimation()
            splashOverlay.visibility = View.GONE
        }
    }

    private fun normalizeTheme(raw: String?): String {
        val v = raw?.trim()?.lowercase() ?: return THEME_DARK
        return when (v) {
            THEME_LIGHT -> THEME_LIGHT
            "system" -> {
                val mask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
                if (mask == Configuration.UI_MODE_NIGHT_YES) THEME_DARK else THEME_LIGHT
            }
            else -> THEME_DARK
        }
    }

    private fun readThemeFromCookie(url: String): String? {
        return try {
            val cookieStr = CookieManager.getInstance().getCookie(url) ?: return null
            val match = Regex("(?:^|;\\s*)gt_theme=([^;]+)").find(cookieStr) ?: return null
            val raw = Uri.decode(match.groupValues[1]).trim().lowercase()
            if (raw == THEME_LIGHT || raw == THEME_DARK || raw == "system") raw else null
        } catch (_: Exception) {
            null
        }
    }

    private fun resolveInitialTheme(): String {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val stored = prefs.getString(PREF_THEME, null)
        if (!stored.isNullOrBlank()) {
            return normalizeTheme(stored)
        }
        val fromCookie = readThemeFromCookie(BuildConfig.BASE_URL)
            ?: readThemeFromCookie(BuildConfig.MARKETING_URL)
            ?: readThemeFromCookie(BuildConfig.TERMINAL_URL)
        return normalizeTheme(fromCookie ?: THEME_DARK)
    }

    private fun syncThemeCookie(theme: String) {
        val actual = normalizeTheme(theme)
        try {
            val cm = CookieManager.getInstance()
            cm.setAcceptCookie(true)
            val origins = listOf(
                BuildConfig.MARKETING_URL,
                BuildConfig.BASE_URL,
                BuildConfig.TERMINAL_URL
            )
            for (origin in origins) {
                cm.setCookie(origin, "gt_theme_v2=; Path=/; Max-Age=0")
                cm.setCookie(origin, "gt_theme_v2=; Path=/; Domain=.goltree.com; Max-Age=0")
                cm.setCookie(origin, "gt_theme=; Path=/; Max-Age=0")
                cm.setCookie(
                    origin,
                    "gt_theme=$actual; Path=/; Domain=.goltree.com; Max-Age=$COOKIE_MAX_AGE_SEC; SameSite=Lax; Secure"
                )
            }
            cm.flush()
        } catch (_: Exception) {
        }
    }

    private fun applyThemeChrome(theme: String) {
        val actual = normalizeTheme(theme)
        val isLight = (actual == THEME_LIGHT)

        val bgColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_bg else R.color.goltree_bg
        )
        val surfaceColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_surface else R.color.goltree_surface
        )
        val goldColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_gold else R.color.goltree_gold
        )
        val textColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_text else R.color.goltree_text
        )
        val mutedColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_muted else R.color.goltree_muted
        )

        rootContainer.setBackgroundColor(bgColor)
        window.setBackgroundDrawable(ColorDrawable(bgColor))
        @Suppress("DEPRECATION")
        window.statusBarColor = bgColor
        @Suppress("DEPRECATION")
        window.navigationBarColor = bgColor
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
        }
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = isLight
            isAppearanceLightNavigationBars = isLight
        }

        if (::webView.isInitialized) {
            webView.setBackgroundColor(bgColor)
        }
        if (isLight) {
            swipeRefresh.setColorSchemeResources(R.color.goltree_light_gold, R.color.goltree_up)
        } else {
            swipeRefresh.setColorSchemeResources(R.color.goltree_gold, R.color.goltree_up)
        }
        swipeRefresh.setProgressBackgroundColorSchemeColor(surfaceColor)
        progressBar.progressTintList = ColorStateList.valueOf(goldColor)

        bottomNavContainer.setBackgroundColor(Color.TRANSPARENT)
        bottomNavPill.setBackgroundResource(
            if (isLight) R.drawable.bg_capsule_nav_light else R.drawable.bg_capsule_nav_dark
        )

        splashOverlay.setBackgroundColor(bgColor)
        splashTitle.setTextColor(textColor)
        splashTagline.setTextColor(goldColor)
        val goldBodyRes = if (isLight) R.drawable.bg_candle_gold_light else R.drawable.bg_candle_gold
        val goldWickRes = if (isLight) R.drawable.bg_candle_wick_gold_light else R.drawable.bg_candle_wick_gold
        goldCandleBodies.forEach { it.setBackgroundResource(goldBodyRes) }
        goldCandleWicks.forEach { it.setBackgroundResource(goldWickRes) }

        offlineOverlay.setBackgroundColor(bgColor)
        offlineTitle.setTextColor(textColor)
        offlineBody.setTextColor(mutedColor)
        retryButton.backgroundTintList = ColorStateList.valueOf(goldColor)
        retryButton.setTextColor(bgColor)

        if (::tabViewsMap.isInitialized) {
            setActiveTab(activeTab)
        }
    }

    private fun applyThemeFromWeb(rawTheme: String, updateCookies: Boolean) {
        val actual = normalizeTheme(rawTheme)
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val changed = (actual != currentTheme)
        currentTheme = actual
        prefs.edit().putString(PREF_THEME, actual).apply()
        if (updateCookies) {
            syncThemeCookie(actual)
        }
        if (changed) {
            runOnUiThread { applyThemeChrome(actual) }
        }
    }

    private fun setupBottomNav() {
        tabViewsMap = mapOf(
            NavTab.DASHBOARD to TabViews(
                findViewById(R.id.tabDashboard),
                findViewById(R.id.iconDashboard),
                findViewById(R.id.labelDashboard)
            ),
            NavTab.CHART to TabViews(
                findViewById(R.id.tabChart),
                findViewById(R.id.iconChart),
                findViewById(R.id.labelChart)
            ),
            NavTab.MARKETS to TabViews(
                findViewById(R.id.tabMarkets),
                findViewById(R.id.iconMarkets),
                findViewById(R.id.labelMarkets)
            ),
            NavTab.WALLET to TabViews(
                findViewById(R.id.tabWallet),
                findViewById(R.id.iconWallet),
                findViewById(R.id.labelWallet)
            ),
            NavTab.ACCOUNT to TabViews(
                findViewById(R.id.tabAccount),
                findViewById(R.id.iconAccount),
                findViewById(R.id.labelAccount)
            )
        )

        for ((tab, views) in tabViewsMap) {
            views.container.setOnClickListener {
                CookieManager.getInstance().flush()
                triggerHaptic(12L)
                val wasOffline = (offlineOverlay.visibility == View.VISIBLE)
                val isSameLocation = isSameNormalizedUrl(webView.url, tab.url)
                setActiveTab(tab)
                offlineOverlay.visibility = View.GONE
                swipeRefresh.isEnabled = (tab != NavTab.CHART)
                if (tab == NavTab.CHART) swipeRefresh.isRefreshing = false
                if (!wasOffline && isSameLocation) {
                    webView.evaluateJavascript("window.scrollTo({ top: 0, behavior: 'smooth' });", null)
                } else {
                    syncUiForUrl(tab.url)
                    webView.loadUrl(tab.url)
                }
            }
        }
        setActiveTab(NavTab.DASHBOARD)
    }

    private fun isSameNormalizedUrl(a: String?, b: String?): Boolean {
        if (a.isNullOrBlank() || b.isNullOrBlank()) return false
        return try {
            val ua = Uri.parse(a)
            val ub = Uri.parse(b)
            val ha = (ua.host ?: "").lowercase()
            val hb = (ub.host ?: "").lowercase()
            val pa = (ua.path ?: "/").trimEnd('/').ifEmpty { "/" }
            val pb = (ub.path ?: "/").trimEnd('/').ifEmpty { "/" }
            ha == hb && pa == pb
        } catch (_: Exception) {
            false
        }
    }

    private fun setActiveTab(selected: NavTab) {
        activeTab = selected
        val isLight = (currentTheme == THEME_LIGHT)
        val activeColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_gold else R.color.goltree_nav_active
        )
        val inactiveColor = ContextCompat.getColor(
            this,
            if (isLight) R.color.goltree_light_nav_inactive else R.color.goltree_nav_inactive
        )
        val activePillRes = if (isLight) {
            R.drawable.bg_capsule_tab_active_light
        } else {
            R.drawable.bg_capsule_tab_active_dark
        }
        for ((tab, views) in tabViewsMap) {
            val isSelected = (tab == selected)
            val tint = if (isSelected) activeColor else inactiveColor
            views.container.setBackgroundResource(
                if (isSelected) activePillRes else R.drawable.bg_capsule_tab_inactive_ripple
            )
            ImageViewCompat.setImageTintList(views.icon, ColorStateList.valueOf(tint))
            views.label.setTextColor(tint)
            views.label.setTypeface(null, if (isSelected) Typeface.BOLD else Typeface.NORMAL)
        }
    }

    private fun resolveTabForUrl(url: String?): NavTab {
        if (url.isNullOrBlank()) return activeTab
        val lower = url.lowercase()
        val uri = try { Uri.parse(lower) } catch (_: Exception) { null }
        val host = uri?.host ?: ""
        val path = uri?.path ?: ""

        if (host.contains("tv.goltree.com") || path.contains("/webtrading")) {
            return NavTab.CHART
        }
        if (path.contains("/pa/payments") || path.contains("/wallet") || path.contains("/deposit") || path.contains("/withdraw")) {
            return NavTab.WALLET
        }
        if (path.contains("/pa/insights") || path.contains("/signals") || path.contains("/markets")) {
            return NavTab.MARKETS
        }
        if (path.contains("/pa/settings") || path.contains("/security") || path.contains("/profile") || path.contains("/kyc")) {
            return NavTab.ACCOUNT
        }
        if (path.contains("/pa/trading") || path.startsWith("/pa")) {
            return NavTab.DASHBOARD
        }
        return activeTab
    }

    private fun shouldHideBottomNav(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val uri = try { Uri.parse(url.lowercase()) } catch (_: Exception) { return false }
        val host = uri.host ?: ""
        val path = uri.path ?: ""
        return host == "tv.goltree.com" || host.endsWith(".tv.goltree.com") ||
            path.contains("/webtrading") ||
            path == "/login" || path.startsWith("/login/") ||
            path == "/register" || path.startsWith("/register/") ||
            path.startsWith("/auth/login") || path.startsWith("/auth/register") ||
            path.startsWith("/forgot-password") || path.startsWith("/reset-password")
    }

    private fun updateBottomNavVisibility() {
        val shouldHide = isNavHiddenRoute || isImeVisible || customView != null
        bottomNavContainer.visibility = if (shouldHide) View.GONE else View.VISIBLE
    }

    private fun syncUiForUrl(url: String?) {
        val noSwipe = isNoSwipeUrl(url)
        swipeRefresh.isEnabled = !noSwipe
        if (noSwipe) swipeRefresh.isRefreshing = false

        isNavHiddenRoute = shouldHideBottomNav(url)
        if (!isNavHiddenRoute) {
            setActiveTab(resolveTabForUrl(url))
        }
        updateBottomNavVisibility()
    }

    private fun applySafeInsets() {
        val baseBottomMarginPx = (12f * resources.displayMetrics.density).toInt()
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            isImeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
            updateBottomNavVisibility()
            val bottom = maxOf(bars.bottom, ime.bottom)
            v.setPadding(bars.left, bars.top, bars.right, bottom)
            val lp = bottomNavContainer.layoutParams as? FrameLayout.LayoutParams
            if (lp != null && lp.bottomMargin != baseBottomMarginPx) {
                lp.bottomMargin = baseBottomMarginPx
                bottomNavContainer.layoutParams = lp
            }
            insets
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractStartUrl(intent)?.let { url ->
            syncUiForUrl(url)
            webView.loadUrl(url)
        }
    }

    private fun extractStartUrl(intent: Intent?): String? {
        val notifUrl = intent?.getStringExtra(NotificationHelper.EXTRA_URL)?.trim()
            ?: intent?.getStringExtra(NotificationHelper.LEGACY_PUSH_URL)?.trim()
        if (!notifUrl.isNullOrEmpty()) {
            return GoltreeNotificationStore.resolveNotificationUrl(notifUrl)
        }
        val uri = intent?.data ?: return null
        if (uri.scheme == "goltree") {
            return when (uri.host?.lowercase()) {
                "terminal" -> {
                    val sym = uri.getQueryParameter("symbol")
                    val acc = uri.getQueryParameter("accountId")
                    val builder = Uri.parse(BuildConfig.TERMINAL_URL).buildUpon()
                    if (!sym.isNullOrBlank()) builder.appendQueryParameter("symbol", sym)
                    if (!acc.isNullOrBlank()) builder.appendQueryParameter("accountId", acc)
                    builder.build().toString()
                }
                "dashboard" -> NavTab.DASHBOARD.url
                "open" -> {
                    val target = uri.getQueryParameter("url")
                    if (!target.isNullOrBlank() && isTrustedGoltreeUrl(target)) target
                    else NavTab.DASHBOARD.url
                }
                else -> null
            }
        }
        val data = intent.dataString ?: return null
        return if (isTrustedGoltreeUrl(data)) data else null
    }

    private fun isInternalHost(host: String): Boolean {
        val h = host.lowercase()
        return h == "goltree.com" || h.endsWith(".goltree.com")
    }

    private fun isTrustedGoltreeUrl(url: String): Boolean {
        return try {
            val uri = Uri.parse(url)
            uri.scheme?.lowercase() == "https" && isInternalHost(uri.host ?: "")
        } catch (_: Exception) {
            false
        }
    }

    private fun isInAppCheckoutHost(host: String): Boolean {
        val h = host.lowercase()
        return h == "checkout.stripe.com" || h.endsWith(".stripe.com")
    }

    private fun isNoSwipeUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val u = url.lowercase()
        return u.contains("tv.goltree.com") || u.contains("/webtrading")
    }

    private fun snapshotSessionCookie(urlHint: String? = null) {
        try {
            val cookie = CookieManager.getInstance().getCookie(BuildConfig.BASE_URL)
            if (GoltreeNotificationStore.hasActiveSession(cookie)) {
                GoltreeNotificationStore.saveSessionCookie(applicationContext, cookie)
                val uri = urlHint?.let { try { Uri.parse(it.lowercase()) } catch (_: Exception) { null } }
                val host = uri?.host ?: ""
                if (host == "dash.goltree.com" || host == "tv.goltree.com") {
                    maybePromptPostLoginNotifications()
                }
            } else if (urlHint != null) {
                val lower = urlHint.lowercase()
                if (lower.contains("/login") || lower.contains("/register") || lower.contains("/auth/")) {
                    GoltreeNotificationStore.clearSessionCookie(applicationContext)
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun startForegroundNotificationPoller() {
        stopForegroundNotificationPoller()
        try {
            notifPollFuture = notifExecutor.scheduleWithFixedDelay(
                { pollNotificationsNow() },
                2L,
                6L,
                TimeUnit.SECONDS
            )
        } catch (_: Exception) {
        }
    }

    private fun stopForegroundNotificationPoller() {
        try {
            notifPollFuture?.cancel(false)
            notifPollFuture = null
        } catch (_: Exception) {
        }
    }

    private fun pollNotificationsNow() {
        try {
            val liveCookie = CookieManager.getInstance().getCookie(BuildConfig.BASE_URL)
            if (GoltreeNotificationStore.hasActiveSession(liveCookie)) {
                GoltreeNotificationStore.saveSessionCookie(applicationContext, liveCookie)
                GoltreeNotificationWorker.syncUnreadNotifications(
                    context = applicationContext,
                    cookieOverride = liveCookie,
                    userAgent = effectiveUserAgent,
                    onMissingPermission = { id, title, body, url ->
                        pendingNotification = PendingNotification(id, title, body, url)
                        requestNotificationPermissionInteractive(openSettingsIfDenied = false)
                    }
                )
            } else {
                GoltreeNotificationStore.clearSessionCookie(applicationContext)
            }
        } catch (_: Exception) {
        }
    }

    private fun injectNativeAppFlag(targetWebView: WebView?) {
        val js = """
            (function(){
              try {
                if (document.documentElement) {
                  document.documentElement.classList.add('goltree-native-app');
                }
                window.__GOLTREE_NATIVE_APP__ = true;
                if (!window.__GOLTREE_HISTORY_HOOKED__) {
                  window.__GOLTREE_HISTORY_HOOKED__ = true;
                  var notify = function() {
                    try {
                      if (document.documentElement) {
                        document.documentElement.classList.add('goltree-native-app');
                      }
                      if (window.GoltreeNative && typeof window.GoltreeNative.onRouteChange === 'function') {
                        window.GoltreeNative.onRouteChange(window.location.href);
                      }
                    } catch(e) {}
                  };
                  var origPush = history.pushState;
                  history.pushState = function() {
                    var r = origPush.apply(this, arguments);
                    notify();
                    return r;
                  };
                  var origReplace = history.replaceState;
                  history.replaceState = function() {
                    var r = origReplace.apply(this, arguments);
                    notify();
                    return r;
                  };
                  window.addEventListener('popstate', notify);
                }
              } catch(e) {}
            })();
        """.trimIndent()
        targetWebView?.evaluateJavascript(js, null)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        with(webView.settings) {
            javaScriptEnabled = true
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(true)
            domStorageEnabled = true
            databaseEnabled = true
            loadsImagesAutomatically = true
            allowFileAccess = true
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_DEFAULT
            val baseUa = userAgentString ?: ""
            val suffix = "GoltreeApp/${BuildConfig.VERSION_NAME}"
            userAgentString = buildString {
                append(baseUa.trim())
                if (!baseUa.contains("GoltreeAndroid/")) {
                    append(" GoltreeAndroid/${BuildConfig.VERSION_NAME}")
                }
                if (!baseUa.contains("GoltreeApp/")) {
                    append(" $suffix")
                }
            }
            effectiveUserAgent = userAgentString
        }

        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.setBackgroundColor(
            ContextCompat.getColor(
                this,
                if (currentTheme == THEME_LIGHT) R.color.goltree_light_bg else R.color.goltree_bg
            )
        )
        webView.addJavascriptInterface(GoltreeJsBridge(), "GoltreeNative")

        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            val cleanUrl = url ?: return@setDownloadListener
            val guessedName = URLUtil.guessFileName(cleanUrl, contentDisposition, mimeType)

            when {
                cleanUrl.startsWith("data:image/", ignoreCase = true) -> {
                    val imgName = if (guessedName.endsWith(".png", true) || guessedName.endsWith(".jpg", true) || guessedName.endsWith(".webp", true)) {
                        guessedName
                    } else {
                        "goltree-chart-${System.currentTimeMillis()}.png"
                    }
                    saveSnapshotToGallery(cleanUrl, imgName)
                }
                cleanUrl.startsWith("data:", ignoreCase = true) -> {
                    saveDataUrlToDownloads(cleanUrl, guessedName, mimeType ?: "application/octet-stream")
                }
                cleanUrl.startsWith("blob:", ignoreCase = true) -> {
                    handleBlobDownload(cleanUrl, guessedName, mimeType ?: "")
                }
                else -> {
                    try {
                        val request = DownloadManager.Request(Uri.parse(cleanUrl)).apply {
                            setMimeType(mimeType)
                            val cookie = CookieManager.getInstance().getCookie(cleanUrl)
                            if (!cookie.isNullOrBlank()) addRequestHeader("cookie", cookie)
                            addRequestHeader("User-Agent", userAgent)
                            setTitle(guessedName)
                            setDescription("Downloading from Goltree")
                            setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                            setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, guessedName)
                        }
                        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                        dm.enqueue(request)
                        Toast.makeText(this, "Downloading file…", Toast.LENGTH_SHORT).show()
                    } catch (_: Exception) {
                        openCustomTab(Uri.parse(cleanUrl))
                    }
                }
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                val host = uri.host?.lowercase() ?: ""

                if (!request.isForMainFrame) return false
                if (scheme in setOf("about", "blob", "data", "javascript", "")) return false

                if (scheme in setOf("upi", "tez", "gpay", "phonepe", "paytmmp", "bhim", "whatsapp", "tel", "mailto", "intent")
                    || host == "t.me" || host == "telegram.me" || host == "wa.me"
                ) {
                    openExternalUri(uri)
                    return true
                }

                if (isInternalHost(host) || isInAppCheckoutHost(host)) {
                    return false
                }

                if (scheme == "http" || scheme == "https") {
                    openCustomTab(uri)
                    return true
                }

                openExternalUri(uri)
                return true
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                progressBar.visibility = View.VISIBLE
                offlineOverlay.visibility = View.GONE
                syncUiForUrl(url)
                injectNativeAppFlag(view)
            }

            override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
                super.doUpdateVisitedHistory(view, url, isReload)
                syncUiForUrl(url)
                injectNativeAppFlag(view)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
                syncUiForUrl(url)
                injectNativeAppFlag(view)
                if (url != null && isTrustedGoltreeUrl(url)) {
                    readThemeFromCookie(url)?.let { cookieTheme ->
                        val resolved = normalizeTheme(cookieTheme)
                        if (resolved != currentTheme) {
                            applyThemeFromWeb(resolved, updateCookies = false)
                        }
                    }
                }
                hideSplashOverlay(animate = true)
                CookieManager.getInstance().flush()
                if (url != null && isTrustedGoltreeUrl(url)) {
                    snapshotSessionCookie(url)
                    syncDeviceWithBackend(force = false)
                }
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    swipeRefresh.isRefreshing = false
                    progressBar.visibility = View.GONE
                    hideSplashOverlay(animate = false)
                    offlineOverlay.visibility = View.VISIBLE
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                if (newProgress >= 100) progressBar.visibility = View.GONE
            }

            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val tempWebView = WebView(this@MainActivity)
                tempWebView.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                        val targetUri = req.url ?: return true
                        val host = targetUri.host?.lowercase() ?: ""
                        if (isInternalHost(host) || isInAppCheckoutHost(host)) {
                            webView.loadUrl(targetUri.toString())
                        } else if (targetUri.scheme in setOf("http", "https")) {
                            openCustomTab(targetUri)
                        } else {
                            openExternalUri(targetUri)
                        }
                        tempWebView.destroy()
                        return true
                    }
                }
                transport.webView = tempWebView
                resultMsg.sendToTarget()
                return true
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (customView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                customView = view
                customViewCallback = callback
                updateBottomNavVisibility()
                (window.decorView as FrameLayout).addView(
                    view,
                    FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                )
            }

            override fun onHideCustomView() {
                val v = customView ?: return
                (window.decorView as FrameLayout).removeView(v)
                customView = null
                customViewCallback?.onCustomViewHidden()
                customViewCallback = null
                updateBottomNavVisibility()
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val host = request.origin?.host?.lowercase() ?: ""
                if (!isInternalHost(host)) {
                    request.deny()
                    return
                }
                val neededAndroidPerms = mutableListOf<String>()
                val alreadyAllowed = mutableListOf<String>()
                for (res in request.resources) {
                    when (res) {
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> {
                            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                                alreadyAllowed.add(res)
                            } else {
                                neededAndroidPerms.add(Manifest.permission.CAMERA)
                            }
                        }
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> {
                            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                alreadyAllowed.add(res)
                            } else {
                                neededAndroidPerms.add(Manifest.permission.RECORD_AUDIO)
                            }
                        }
                        PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID -> {
                            alreadyAllowed.add(res)
                        }
                    }
                }

                if (neededAndroidPerms.isNotEmpty()) {
                    pendingWebPermissionRequest = request
                    runOnUiThread {
                        ActivityCompat.requestPermissions(
                            this@MainActivity,
                            neededAndroidPerms.distinct().toTypedArray(),
                            REQ_WEB_MEDIA
                        )
                    }
                } else if (alreadyAllowed.isNotEmpty()) {
                    runOnUiThread { request.grant(alreadyAllowed.toTypedArray()) }
                } else {
                    request.deny()
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                val intent = try {
                    fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                } catch (_: Exception) {
                    Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                }

                val missingPerms = mutableListOf<String>()
                val mediaPerm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    Manifest.permission.READ_MEDIA_IMAGES
                } else {
                    Manifest.permission.READ_EXTERNAL_STORAGE
                }
                if (ContextCompat.checkSelfPermission(this@MainActivity, mediaPerm) != PackageManager.PERMISSION_GRANTED) {
                    missingPerms.add(mediaPerm)
                }
                if (fileChooserParams?.isCaptureEnabled == true &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                ) {
                    missingPerms.add(Manifest.permission.CAMERA)
                }

                if (missingPerms.isNotEmpty()) {
                    pendingFileChooserIntent = intent
                    ActivityCompat.requestPermissions(
                        this@MainActivity,
                        missingPerms.toTypedArray(),
                        REQ_FILE_CHOOSER
                    )
                    return true
                }

                return launchFileChooserSafe(intent)
            }
        }
    }

    private fun launchFileChooserSafe(intent: Intent): Boolean {
        return try {
            fileChooserLauncher.launch(intent)
            true
        } catch (_: Exception) {
            filePathCallback?.onReceiveValue(null)
            filePathCallback = null
            Toast.makeText(this, "Unable to open file picker", Toast.LENGTH_SHORT).show()
            false
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        when (requestCode) {
            REQ_NOTIFICATIONS -> {
                val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED ||
                    NotificationHelper.hasPostPermission(this)
                val queued = pendingNotification
                pendingNotification = null
                if (granted) {
                    initFcmIfConfigured()
                    if (queued != null) {
                        NotificationHelper.show(
                            context = this,
                            title = queued.title,
                            body = queued.body,
                            targetUrl = queued.url,
                            notifId = queued.id
                        )
                    }
                }
            }
            REQ_STORAGE_SNAPSHOT -> {
                val pending = pendingSnapshot
                pendingSnapshot = null
                val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
                if (granted && pending != null) {
                    saveSnapshotToGallery(pending.first, pending.second)
                } else if (!granted && pending != null) {
                    Toast.makeText(this, "Storage permission is needed to save snapshots", Toast.LENGTH_SHORT).show()
                }
            }
            REQ_WEB_MEDIA -> {
                val req = pendingWebPermissionRequest
                pendingWebPermissionRequest = null
                if (req != null) {
                    val allowed = mutableListOf<String>()
                    for (res in req.resources) {
                        when (res) {
                            PermissionRequest.RESOURCE_VIDEO_CAPTURE -> {
                                if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                                    allowed.add(res)
                                }
                            }
                            PermissionRequest.RESOURCE_AUDIO_CAPTURE -> {
                                if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                    allowed.add(res)
                                }
                            }
                            PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID -> {
                                allowed.add(res)
                            }
                        }
                    }
                    if (allowed.isNotEmpty()) {
                        req.grant(allowed.toTypedArray())
                    } else {
                        req.deny()
                    }
                }
            }
            REQ_FILE_CHOOSER -> {
                val intent = pendingFileChooserIntent
                pendingFileChooserIntent = null
                if (intent != null) {
                    launchFileChooserSafe(intent)
                } else {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = null
                }
            }
        }
    }

    private fun handleBlobDownload(blobUrl: String, fileName: String, mimeType: String) {
        val safeUrl = JSONObject.quote(blobUrl)
        val safeFile = JSONObject.quote(fileName)
        val safeMime = JSONObject.quote(mimeType)
        val js = """
            (function(){
              try {
                fetch($safeUrl).then(function(r){ return r.blob(); }).then(function(blob){
                  var reader = new FileReader();
                  reader.onloadend = function() {
                    var dataUrl = reader.result || '';
                    var m = blob.type || $safeMime || '';
                    if (m.indexOf('image/') === 0 || dataUrl.indexOf('data:image/') === 0) {
                      window.GoltreeNative && window.GoltreeNative.saveSnapshot(dataUrl, $safeFile);
                    } else {
                      window.GoltreeNative && window.GoltreeNative.saveDataDownload(dataUrl, $safeFile, m);
                    }
                  };
                  reader.readAsDataURL(blob);
                }).catch(function(){});
              } catch(e) {}
            })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    private fun sanitizeFileName(raw: String, defaultExt: String): String {
        val cleaned = raw
            .substringAfterLast('/')
            .substringAfterLast('\\')
            .replace(Regex("[^A-Za-z0-9._-]"), "_")
            .trim('_')
        val base = if (cleaned.isBlank()) "goltree-snapshot-${System.currentTimeMillis()}" else cleaned
        return if (base.contains('.')) base else "$base.$defaultExt"
    }

    private fun decodeDataUrlBytes(dataUrl: String): ByteArray? {
        return try {
            val commaIdx = dataUrl.indexOf(',')
            val payload = if (commaIdx >= 0) dataUrl.substring(commaIdx + 1) else dataUrl
            val isBase64 = commaIdx < 0 || dataUrl.substring(0, commaIdx).contains(";base64", ignoreCase = true)
            if (isBase64) {
                Base64.decode(payload.trim(), Base64.DEFAULT)
            } else {
                Uri.decode(payload).toByteArray(Charsets.UTF_8)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun saveSnapshotToGallery(dataUrl: String, fileName: String): Boolean {
        val bytes = decodeDataUrlBytes(dataUrl) ?: return false
        if (bytes.isEmpty()) return false

        val safeName = sanitizeFileName(fileName, "png").let {
            if (it.endsWith(".png", ignoreCase = true)) it else "$it.png"
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            pendingSnapshot = Pair(dataUrl, safeName)
            runOnUiThread {
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE),
                    REQ_STORAGE_SNAPSHOT
                )
            }
            return true
        }

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
                    put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                    put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Goltree")
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: return false
                try {
                    contentResolver.openOutputStream(uri)?.use { out ->
                        out.write(bytes)
                        out.flush()
                    } ?: return false
                    val doneValues = ContentValues().apply {
                        put(MediaStore.Images.Media.IS_PENDING, 0)
                    }
                    contentResolver.update(uri, doneValues, null, null)
                } catch (e: Exception) {
                    contentResolver.delete(uri, null, null)
                    throw e
                }
            } else {
                @Suppress("DEPRECATION")
                val dir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                    "Goltree"
                )
                if (!dir.exists()) dir.mkdirs()
                val outFile = File(dir, safeName)
                FileOutputStream(outFile).use { out ->
                    out.write(bytes)
                    out.flush()
                }
                MediaScannerConnection.scanFile(
                    this,
                    arrayOf(outFile.absolutePath),
                    arrayOf("image/png"),
                    null
                )
            }

            triggerHaptic(20L)
            runOnUiThread {
                Toast.makeText(
                    this,
                    "Chart snapshot saved to Gallery (Pictures/Goltree)",
                    Toast.LENGTH_LONG
                ).show()
            }
            true
        } catch (_: Exception) {
            runOnUiThread {
                Toast.makeText(this, "Could not save chart snapshot", Toast.LENGTH_SHORT).show()
            }
            false
        }
    }

    private fun saveDataUrlToDownloads(dataUrl: String, fileName: String, mimeType: String): Boolean {
        val bytes = decodeDataUrlBytes(dataUrl) ?: return false
        if (bytes.isEmpty()) return false
        val safeName = sanitizeFileName(fileName, "bin")
        val resolvedMime = mimeType.ifBlank { "application/octet-stream" }

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, resolvedMime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return false
                contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                    out.flush()
                } ?: return false
                contentResolver.update(
                    uri,
                    ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) },
                    null,
                    null
                )
            } else {
                @Suppress("DEPRECATION")
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!dir.exists()) dir.mkdirs()
                val outFile = File(dir, safeName)
                FileOutputStream(outFile).use { out ->
                    out.write(bytes)
                    out.flush()
                }
                MediaScannerConnection.scanFile(this, arrayOf(outFile.absolutePath), arrayOf(resolvedMime), null)
            }
            runOnUiThread {
                Toast.makeText(this, "Saved to Downloads/$safeName", Toast.LENGTH_SHORT).show()
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun triggerHaptic(ms: Long) {
        try {
            val dur = ms.coerceIn(10, 250)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
                    .vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                val v = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    v.vibrate(dur)
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    (window.decorView as FrameLayout).removeView(customView)
                    customView = null
                    customViewCallback?.onCustomViewHidden()
                    customViewCallback = null
                    updateBottomNavVisibility()
                    return
                }
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    val now = System.currentTimeMillis()
                    if (now - lastBackPressMs < 2000L) {
                        finish()
                    } else {
                        lastBackPressMs = now
                        Toast.makeText(this@MainActivity, "Press back again to exit", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })
    }

    private fun openExternalUri(uri: Uri) {
        try {
            val intent = if (uri.scheme == "intent") Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
            else Intent(Intent.ACTION_VIEW, uri)
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "No app installed to open this link", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
        }
    }

    private fun openCustomTab(uri: Uri) {
        try {
            CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(this, uri)
        } catch (_: Exception) {
            openExternalUri(uri)
        }
    }

    private fun requestInitialNotificationPermissionOnce() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        if (NotificationHelper.hasPostPermission(this)) return
        if (GoltreeNotificationStore.hasPromptedNotifications(this)) return

        GoltreeNotificationStore.setPromptedNotifications(this, true)
        ActivityCompat.requestPermissions(
            this,
            arrayOf(Manifest.permission.POST_NOTIFICATIONS),
            REQ_NOTIFICATIONS
        )
    }

    private fun maybePromptPostLoginNotifications() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        if (NotificationHelper.hasPostPermission(this)) return
        if (GoltreeNotificationStore.hasPromptedPostLoginNotifications(this)) return

        GoltreeNotificationStore.setPromptedPostLoginNotifications(this, true)
        runOnUiThread {
            if (!NotificationHelper.hasPostPermission(this)) {
                val canAskDialog = !GoltreeNotificationStore.hasPromptedNotifications(this) ||
                    ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS)
                if (canAskDialog) {
                    GoltreeNotificationStore.setPromptedNotifications(this, true)
                    ActivityCompat.requestPermissions(
                        this,
                        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                        REQ_NOTIFICATIONS
                    )
                }
            }
        }
    }

    private fun requestNotificationPermissionInteractive(openSettingsIfDenied: Boolean) {
        runOnUiThread {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (NotificationHelper.hasPostPermission(this)) {
                    initFcmIfConfigured()
                    return@runOnUiThread
                }
                val alreadyPrompted = GoltreeNotificationStore.hasPromptedNotifications(this)
                val showRationale = ActivityCompat.shouldShowRequestPermissionRationale(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                )
                if (!alreadyPrompted || showRationale) {
                    GoltreeNotificationStore.setPromptedNotifications(this, true)
                    ActivityCompat.requestPermissions(
                        this,
                        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                        REQ_NOTIFICATIONS
                    )
                } else if (openSettingsIfDenied) {
                    openAppNotificationSettings()
                }
            } else if (openSettingsIfDenied && !NotificationManagerCompat.from(this).areNotificationsEnabled()) {
                openAppNotificationSettings()
            }
        }
    }

    private fun openAppNotificationSettings() {
        try {
            val intent = Intent().apply {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    action = Settings.ACTION_APP_NOTIFICATION_SETTINGS
                    putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                } else {
                    action = Settings.ACTION_APPLICATION_DETAILS_SETTINGS
                    data = Uri.fromParts("package", packageName, null)
                }
            }
            startActivity(intent)
        } catch (_: Exception) {
        }
    }

    private fun initFcmIfConfigured() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        deviceId = prefs.getString("device_id", "") ?: ""
        if (deviceId.isBlank()) {
            deviceId = UUID.randomUUID().toString()
            prefs.edit().putString("device_id", deviceId).apply()
        }
        cachedFcmToken = prefs.getString("fcm_token", "") ?: ""
        if (!BuildConfig.FCM_ENABLED) return
        try {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                if (!token.isNullOrBlank()) {
                    cachedFcmToken = token
                    prefs.edit().putString("fcm_token", token).apply()
                    registerDeviceDirect()
                    runOnUiThread { syncDeviceWithBackend(force = true) }
                }
            }
            FirebaseMessaging.getInstance().subscribeToTopic("goltree_traders")
        } catch (_: Exception) {
        }
    }

    private fun registerDeviceDirect() {
        val uaSnapshot = effectiveUserAgent
        Thread {
            try {
                val payload = JSONObject().apply {
                    put("deviceId", deviceId)
                    put("fcmToken", cachedFcmToken)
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
                    if (uaSnapshot.isNotBlank()) setRequestProperty("User-Agent", uaSnapshot)
                    val cookie = CookieManager.getInstance().getCookie(BuildConfig.BASE_URL)
                    if (!cookie.isNullOrBlank()) setRequestProperty("Cookie", cookie)
                }
                conn.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                conn.responseCode
                conn.disconnect()
            } catch (_: Exception) {
            }
        }.start()
    }

    private fun syncDeviceWithBackend(force: Boolean) {
        val now = System.currentTimeMillis()
        if (!force && now - lastSyncMs < 20_000L) return
        lastSyncMs = now
        val payload = JSONObject().apply {
            put("deviceId", deviceId)
            put("fcmToken", cachedFcmToken)
            put("platform", "android")
            put("appVersion", BuildConfig.VERSION_NAME)
            put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
            put("osVersion", Build.VERSION.RELEASE ?: "")
        }.toString()
        val js = """
            (function(){
              try {
                fetch('${BuildConfig.BASE_URL}/api/mobile/register-device', {
                  method: 'POST', credentials: 'include',
                  headers: {'Content-Type': 'application/json'},
                  body: ${JSONObject.quote(payload)}
                }).catch(function(){});
              } catch(e) {}
            })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    override fun onResume() {
        super.onResume()
        snapshotSessionCookie(webView.url)
        startForegroundNotificationPoller()
    }

    override fun onPause() {
        stopForegroundNotificationPoller()
        snapshotSessionCookie(webView.url)
        CookieManager.getInstance().flush()
        super.onPause()
    }

    override fun onStop() {
        snapshotSessionCookie(webView.url)
        CookieManager.getInstance().flush()
        super.onStop()
    }

    override fun onDestroy() {
        stopSplashAnimation()
        stopForegroundNotificationPoller()
        try {
            notifExecutor.shutdownNow()
        } catch (_: Exception) {
        }
        CookieManager.getInstance().flush()
        super.onDestroy()
    }

    inner class GoltreeJsBridge {
        @JavascriptInterface fun isNativeApp(): Boolean = true
        @JavascriptInterface fun getAppVersion(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun getPlatform(): String = "android"
        @JavascriptInterface fun isFcmEnabled(): Boolean = BuildConfig.FCM_ENABLED
        @JavascriptInterface fun getFcmToken(): String = cachedFcmToken
        @JavascriptInterface fun getTheme(): String = currentTheme

        @JavascriptInterface
        fun setTheme(theme: String) {
            applyThemeFromWeb(theme, updateCookies = true)
        }

        @JavascriptInterface
        fun showNotification(id: String, title: String, body: String, url: String): Boolean {
            val cleanId = id.trim().ifEmpty { "js-${System.currentTimeMillis()}-${title.hashCode()}" }
            if (!GoltreeNotificationStore.markSeenIfNew(this@MainActivity, cleanId)) {
                return false
            }
            val resolvedUrl = GoltreeNotificationStore.resolveNotificationUrl(url)
            if (NotificationHelper.hasPostPermission(this@MainActivity)) {
                return NotificationHelper.show(
                    context = this@MainActivity,
                    title = title,
                    body = body,
                    targetUrl = resolvedUrl,
                    notifId = cleanId
                )
            }
            pendingNotification = PendingNotification(
                id = cleanId,
                title = title,
                body = body,
                url = resolvedUrl
            )
            requestNotificationPermissionInteractive(openSettingsIfDenied = false)
            return false
        }

        @JavascriptInterface
        fun saveSnapshot(dataUrl: String, fileName: String): Boolean {
            return saveSnapshotToGallery(dataUrl, fileName)
        }

        @JavascriptInterface
        fun saveDataDownload(dataUrl: String, fileName: String, mimeType: String): Boolean {
            return saveDataUrlToDownloads(dataUrl, fileName, mimeType)
        }

        @JavascriptInterface
        fun onRouteChange(url: String) {
            runOnUiThread {
                syncUiForUrl(url)
                snapshotSessionCookie(url)
                CookieManager.getInstance().flush()
            }
        }

        @JavascriptInterface
        fun isNotificationEnabled(): Boolean {
            val sysOn = NotificationManagerCompat.from(this@MainActivity).areNotificationsEnabled()
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                sysOn && NotificationHelper.hasPostPermission(this@MainActivity)
            } else {
                sysOn
            }
        }

        @JavascriptInterface
        fun requestNotificationPermission(): Boolean {
            if (isNotificationEnabled()) return true
            requestNotificationPermissionInteractive(openSettingsIfDenied = true)
            return false
        }

        @JavascriptInterface fun openNotificationSettings() { runOnUiThread { openAppNotificationSettings() } }
        @JavascriptInterface fun openTerminal(symbol: String?) {
            runOnUiThread {
                val url = if (!symbol.isNullOrBlank()) {
                    "${BuildConfig.TERMINAL_URL}/?symbol=${Uri.encode(symbol)}"
                } else NavTab.CHART.url
                syncUiForUrl(url)
                webView.loadUrl(url)
            }
        }
        @JavascriptInterface fun openDashboard() {
            runOnUiThread {
                syncUiForUrl(NavTab.DASHBOARD.url)
                webView.loadUrl(NavTab.DASHBOARD.url)
            }
        }
        @JavascriptInterface fun openExternal(url: String) { runOnUiThread { openExternalUri(Uri.parse(url)) } }
        @JavascriptInterface fun shareText(title: String, text: String, url: String?) {
            runOnUiThread {
                val body = if (!url.isNullOrBlank()) "$text\n$url" else text
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TITLE, title)
                    putExtra(Intent.EXTRA_TEXT, body)
                }
                startActivity(Intent.createChooser(intent, title.ifBlank { "Share" }))
            }
        }
        @JavascriptInterface fun isBiometricAvailable(): Boolean = BiometricLockHelper.isAvailable(this@MainActivity)
        @JavascriptInterface fun authenticateBiometric(callbackName: String) {
            runOnUiThread {
                BiometricLockHelper.authenticate(this@MainActivity) { success ->
                    val safeCb = callbackName.replace(Regex("[^a-zA-Z0-9_.]"), "")
                    if (safeCb.isNotBlank()) {
                        webView.evaluateJavascript("window['$safeCb'] && window['$safeCb']($success);", null)
                    }
                }
            }
        }
        @JavascriptInterface fun vibrate(ms: Long) {
            triggerHaptic(ms)
        }
    }
}
