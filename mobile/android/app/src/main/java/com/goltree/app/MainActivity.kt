package com.goltree.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Typeface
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
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.widget.ImageViewCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

class MainActivity : AppCompatActivity() {

    private enum class NavTab(val url: String) {
        DASHBOARD("${BuildConfig.BASE_URL}/pa/trading/accounts"),
        CHART("${BuildConfig.TERMINAL_URL}/"),
        MARKETS("${BuildConfig.BASE_URL}/pa/insights/signals"),
        WALLET("${BuildConfig.BASE_URL}/pa/payments/deposit"),
        ACCOUNT("${BuildConfig.BASE_URL}/pa/settings/security"),
    }

    private data class TabViews(
        val container: LinearLayout,
        val indicator: View,
        val icon: ImageView,
        val label: TextView
    )

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var splashOverlay: View
    private lateinit var offlineOverlay: View
    private lateinit var bottomNavContainer: View
    private lateinit var tabViewsMap: Map<NavTab, TabViews>

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var pendingWebPermission: PermissionRequest? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSnapshot: Pair<String, String>? = null

    private var activeTab: NavTab = NavTab.DASHBOARD
    private var isImeVisible: Boolean = false
    private var isAuthScreen: Boolean = false
    private var lastBackPressMs: Long = 0L
    private var cachedFcmToken: String = ""
    private var deviceId: String = ""
    private var lastSyncMs: Long = 0L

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

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) initFcmIfConfigured()
    }

    private val startupPermissionsLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            grants[Manifest.permission.POST_NOTIFICATIONS] == true
        ) {
            initFcmIfConfigured()
        }
    }

    private val legacyStoragePermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val pending = pendingSnapshot
        pendingSnapshot = null
        if (granted && pending != null) {
            saveSnapshotToGallery(pending.first, pending.second)
        } else if (!granted && pending != null) {
            Toast.makeText(this, "Storage permission is needed to save snapshots", Toast.LENGTH_SHORT).show()
        }
    }

    private val webPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val req = pendingWebPermission
        pendingWebPermission = null
        if (req != null) {
            val allowed = mutableListOf<String>()
            for (res in req.resources) {
                when (res) {
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE -> {
                        if (grants[Manifest.permission.CAMERA] == true ||
                            ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                        ) {
                            allowed.add(res)
                        }
                    }
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE -> {
                        if (grants[Manifest.permission.RECORD_AUDIO] == true ||
                            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                        ) {
                            allowed.add(res)
                        }
                    }
                    PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID -> {
                        allowed.add(res)
                    }
                }
            }
            if (allowed.isNotEmpty()) req.grant(allowed.toTypedArray()) else req.deny()
        }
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
        offlineOverlay = findViewById(R.id.offlineOverlay)
        bottomNavContainer = findViewById(R.id.bottomNavContainer)

        setupBottomNav()
        applySafeInsets()
        NotificationHelper.ensureChannel(this)
        requestInitialPermissionsOnce()
        initFcmIfConfigured()

        findViewById<Button>(R.id.retryButton).setOnClickListener {
            offlineOverlay.visibility = View.GONE
            webView.reload()
        }

        swipeRefresh.setColorSchemeResources(R.color.goltree_gold)
        swipeRefresh.setProgressBackgroundColorSchemeResource(R.color.goltree_surface)
        swipeRefresh.setOnRefreshListener { webView.reload() }

        configureWebView()
        setupBackNavigation()

        val startUrl = extractStartUrl(intent) ?: NavTab.DASHBOARD.url
        syncUiForUrl(startUrl)
        webView.loadUrl(startUrl)
    }

    private fun setupBottomNav() {
        tabViewsMap = mapOf(
            NavTab.DASHBOARD to TabViews(
                findViewById(R.id.tabDashboard),
                findViewById(R.id.indicatorDashboard),
                findViewById(R.id.iconDashboard),
                findViewById(R.id.labelDashboard)
            ),
            NavTab.CHART to TabViews(
                findViewById(R.id.tabChart),
                findViewById(R.id.indicatorChart),
                findViewById(R.id.iconChart),
                findViewById(R.id.labelChart)
            ),
            NavTab.MARKETS to TabViews(
                findViewById(R.id.tabMarkets),
                findViewById(R.id.indicatorMarkets),
                findViewById(R.id.iconMarkets),
                findViewById(R.id.labelMarkets)
            ),
            NavTab.WALLET to TabViews(
                findViewById(R.id.tabWallet),
                findViewById(R.id.indicatorWallet),
                findViewById(R.id.iconWallet),
                findViewById(R.id.labelWallet)
            ),
            NavTab.ACCOUNT to TabViews(
                findViewById(R.id.tabAccount),
                findViewById(R.id.indicatorAccount),
                findViewById(R.id.iconAccount),
                findViewById(R.id.labelAccount)
            )
        )

        for ((tab, views) in tabViewsMap) {
            views.container.setOnClickListener {
                CookieManager.getInstance().flush()
                triggerHaptic(12L)
                setActiveTab(tab)
                offlineOverlay.visibility = View.GONE
                swipeRefresh.isEnabled = (tab != NavTab.CHART)
                if (tab == NavTab.CHART) swipeRefresh.isRefreshing = false
                webView.loadUrl(tab.url)
            }
        }
        setActiveTab(NavTab.DASHBOARD)
    }

    private fun setActiveTab(selected: NavTab) {
        activeTab = selected
        val activeColor = ContextCompat.getColor(this, R.color.goltree_nav_active)
        val inactiveColor = ContextCompat.getColor(this, R.color.goltree_nav_inactive)
        for ((tab, views) in tabViewsMap) {
            val isSelected = (tab == selected)
            val tint = if (isSelected) activeColor else inactiveColor
            views.indicator.visibility = if (isSelected) View.VISIBLE else View.INVISIBLE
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

    private fun isAuthPath(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val path = try { Uri.parse(url.lowercase()).path ?: "" } catch (_: Exception) { "" }
        return path == "/login" || path.startsWith("/login/") ||
            path == "/register" || path.startsWith("/register/") ||
            path.startsWith("/auth/login") || path.startsWith("/auth/register") ||
            path.startsWith("/forgot-password") || path.startsWith("/reset-password")
    }

    private fun updateBottomNavVisibility() {
        val shouldHide = isAuthScreen || isImeVisible || customView != null
        bottomNavContainer.visibility = if (shouldHide) View.GONE else View.VISIBLE
    }

    private fun syncUiForUrl(url: String?) {
        val noSwipe = isNoSwipeUrl(url)
        swipeRefresh.isEnabled = !noSwipe
        if (noSwipe) swipeRefresh.isRefreshing = false

        isAuthScreen = isAuthPath(url)
        if (!isAuthScreen) {
            setActiveTab(resolveTabForUrl(url))
        }
        updateBottomNavVisibility()
    }

    private fun applySafeInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            isImeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
            updateBottomNavVisibility()
            val bottom = maxOf(bars.bottom, ime.bottom)
            v.setPadding(bars.left, bars.top, bars.right, bottom)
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
        val pushUrl = intent?.getStringExtra("push_url")?.trim()
        if (!pushUrl.isNullOrEmpty()) {
            return when {
                pushUrl.startsWith("https://") -> pushUrl
                pushUrl.startsWith("/") -> "${BuildConfig.BASE_URL}$pushUrl"
                else -> "${BuildConfig.BASE_URL}/$pushUrl"
            }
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
            userAgentString = "$userAgentString GoltreeAndroid/${BuildConfig.VERSION_NAME}"
        }

        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.setBackgroundColor(ContextCompat.getColor(this, R.color.goltree_bg))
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
                if (splashOverlay.visibility == View.VISIBLE) {
                    splashOverlay.animate().alpha(0f).setDuration(220).withEndAction {
                        splashOverlay.visibility = View.GONE
                    }.start()
                }
                CookieManager.getInstance().flush()
                if (url != null && isTrustedGoltreeUrl(url)) {
                    syncDeviceWithBackend(force = false)
                }
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    swipeRefresh.isRefreshing = false
                    progressBar.visibility = View.GONE
                    splashOverlay.visibility = View.GONE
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
                    pendingWebPermission = request
                    webPermissionLauncher.launch(neededAndroidPerms.toTypedArray())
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
                return try {
                    val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    Toast.makeText(this@MainActivity, "Unable to open file picker", Toast.LENGTH_SHORT).show()
                    false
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
                legacyStoragePermissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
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

    private fun requestInitialPermissionsOnce() {
        val prefs = getSharedPreferences("goltree_prefs", Context.MODE_PRIVATE)
        if (prefs.getBoolean("initial_permissions_v2_prompted", false)) return

        val toRequest = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                toRequest.add(Manifest.permission.POST_NOTIFICATIONS)
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                toRequest.add(Manifest.permission.READ_MEDIA_IMAGES)
            }
        } else if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                toRequest.add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            }
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                toRequest.add(Manifest.permission.READ_EXTERNAL_STORAGE)
            }
        }

        prefs.edit().putBoolean("initial_permissions_v2_prompted", true).apply()
        if (toRequest.isNotEmpty()) {
            startupPermissionsLauncher.launch(toRequest.toTypedArray())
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
        val prefs = getSharedPreferences("goltree_prefs", Context.MODE_PRIVATE)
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

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onStop() {
        super.onStop()
        CookieManager.getInstance().flush()
    }

    inner class GoltreeJsBridge {
        @JavascriptInterface fun getAppVersion(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun getPlatform(): String = "android"
        @JavascriptInterface fun isFcmEnabled(): Boolean = BuildConfig.FCM_ENABLED
        @JavascriptInterface fun getFcmToken(): String = cachedFcmToken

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
                CookieManager.getInstance().flush()
            }
        }

        @JavascriptInterface
        fun isNotificationEnabled(): Boolean {
            val sysOn = NotificationManagerCompat.from(this@MainActivity).areNotificationsEnabled()
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                sysOn && ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            } else sysOn
        }

        @JavascriptInterface
        fun requestNotificationPermission(): Boolean {
            if (isNotificationEnabled()) return true
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else openAppNotificationSettings()
            }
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
