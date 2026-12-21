package com.goltree.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Message
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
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
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var splashOverlay: View
    private lateinit var offlineOverlay: View

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var pendingWebPermission: PermissionRequest? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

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

    private val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val req = pendingWebPermission
        pendingWebPermission = null
        if (req != null) {
            val allowed = mutableListOf<String>()
            for (res in req.resources) {
                if (res == PermissionRequest.RESOURCE_VIDEO_CAPTURE) {
                    if (grants[Manifest.permission.CAMERA] == true ||
                        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                    ) {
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

        applySafeInsets()
        NotificationHelper.ensureChannel(this)
        requestNotificationPermissionIfNeeded()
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

        val startUrl = extractStartUrl(intent) ?: "${BuildConfig.BASE_URL}/pa/trading/accounts"
        webView.loadUrl(startUrl)
    }

    private fun applySafeInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = maxOf(bars.bottom, ime.bottom)
            v.setPadding(bars.left, bars.top, bars.right, bottom)
            insets
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractStartUrl(intent)?.let { url ->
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
                "dashboard" -> "${BuildConfig.BASE_URL}/pa/trading/accounts"
                "open" -> {
                    val target = uri.getQueryParameter("url")
                    if (!target.isNullOrBlank() && isTrustedGoltreeUrl(target)) target
                    else "${BuildConfig.BASE_URL}/pa/trading/accounts"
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
            allowFileAccess = false
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "$userAgentString GoltreeAndroid/${BuildConfig.VERSION_NAME}"
        }

        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.setBackgroundColor(ContextCompat.getColor(this, R.color.goltree_bg))
        webView.addJavascriptInterface(GoltreeJsBridge(), "GoltreeNative")

        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            try {
                val request = DownloadManager.Request(Uri.parse(url)).apply {
                    setMimeType(mimeType)
                    val cookie = CookieManager.getInstance().getCookie(url)
                    if (!cookie.isNullOrBlank()) addRequestHeader("cookie", cookie)
                    addRequestHeader("User-Agent", userAgent)
                    val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
                    setTitle(fileName)
                    setDescription("Downloading from Goltree")
                    setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                }
                val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(request)
                Toast.makeText(this, "Downloading file…", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                openCustomTab(Uri.parse(url))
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
                swipeRefresh.isEnabled = !isNoSwipeUrl(url)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
                swipeRefresh.isEnabled = !isNoSwipeUrl(url)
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
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val host = request.origin?.host?.lowercase() ?: ""
                if (!isInternalHost(host)) {
                    request.deny()
                    return
                }
                if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                    if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        runOnUiThread { request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) }
                    } else {
                        pendingWebPermission = request
                        cameraPermissionLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                    }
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

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    (window.decorView as FrameLayout).removeView(customView)
                    customView = null
                    customViewCallback?.onCustomViewHidden()
                    customViewCallback = null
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

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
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

    inner class GoltreeJsBridge {
        @JavascriptInterface fun getAppVersion(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun getPlatform(): String = "android"
        @JavascriptInterface fun isFcmEnabled(): Boolean = BuildConfig.FCM_ENABLED
        @JavascriptInterface fun getFcmToken(): String = cachedFcmToken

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
                } else BuildConfig.TERMINAL_URL
                webView.loadUrl(url)
            }
        }
        @JavascriptInterface fun openDashboard() { runOnUiThread { webView.loadUrl("${BuildConfig.BASE_URL}/pa/trading/accounts") } }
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
    }
}
