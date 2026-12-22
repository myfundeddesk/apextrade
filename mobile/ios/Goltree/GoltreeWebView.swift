import SwiftUI
import WebKit
import SafariServices
import UserNotifications
import Photos
import AVFoundation
import FirebaseCore

private final class GoltreeNotificationStore {
    static let shared = GoltreeNotificationStore()

    private let lock = NSLock()
    private let seenKey = "goltree_seen_notif_ids_v1"
    private let seededKey = "goltree_notif_seeded_v1"
    private let postLoginPromptKey = "goltree_notif_post_login_prompted_v1"
    private let maxSeenIds = 200
    static let firstSyncGraceSeconds: TimeInterval = 30.0

    private let isoFormatterWithFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private let isoFormatterPlain: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    func markSeenIfNew(_ id: String) -> Bool {
        let clean = id.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return false }

        lock.lock()
        defer { lock.unlock() }

        var list = UserDefaults.standard.stringArray(forKey: seenKey) ?? []
        if list.contains(clean) {
            return false
        }
        list.append(clean)
        if list.count > maxSeenIds {
            list = Array(list.suffix(maxSeenIds))
        }
        UserDefaults.standard.set(list, forKey: seenKey)
        return true
    }

    var isSeeded: Bool {
        get {
            lock.lock()
            defer { lock.unlock() }
            return UserDefaults.standard.bool(forKey: seededKey)
        }
        set {
            lock.lock()
            defer { lock.unlock() }
            UserDefaults.standard.set(newValue, forKey: seededKey)
        }
    }

    var hasPromptedPostLogin: Bool {
        get {
            lock.lock()
            defer { lock.unlock() }
            return UserDefaults.standard.bool(forKey: postLoginPromptKey)
        }
        set {
            lock.lock()
            defer { lock.unlock() }
            UserDefaults.standard.set(newValue, forKey: postLoginPromptKey)
        }
    }

    func parseIsoDate(_ raw: String?) -> Date? {
        guard let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return isoFormatterWithFraction.date(from: trimmed) ?? isoFormatterPlain.date(from: trimmed)
    }

    func resolveTargetURLString(_ raw: String?) -> String {
        if let resolved = GoltreeConfig.resolveURL(from: raw) {
            return resolved.absoluteString
        }
        return GoltreeConfig.dashboardURL
    }
}

struct GoltreeWebView: UIViewRepresentable {
    let initialURL: URL
    let currentTheme: String
    @Binding var pendingURL: URL?
    @Binding var currentURL: URL?
    @Binding var reloadTrigger: Int
    @Binding var progress: Double
    @Binding var isLoading: Bool
    @Binding var isOffline: Bool
    @Binding var hasFinishedInitialLoad: Bool

    var onThemeChange: (String) -> Void
    var onThemeSyncedFromCookie: (String) -> Void
    var onOpenSafari: (URL) -> Void
    var onShare: ([Any]) -> Void
    var onToast: (String) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()
        config.preferences.javaScriptCanOpenWindowsAutomatically = true

        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "goltreeNative")
        controller.add(context.coordinator, name: "GoltreeNativeBridge")

        let safeInitialTheme = currentTheme == "light" ? "light" : "dark"
        let bridgeScript = """
        (function() {
          try {
            window.__goltreeTheme = '\(safeInitialTheme)';
            if (document.documentElement) {
              document.documentElement.classList.add('goltree-native-app');
            }
            document.addEventListener('DOMContentLoaded', function() {
              if (document.documentElement) {
                document.documentElement.classList.add('goltree-native-app');
              }
            });
            window.__GOLTREE_NATIVE_APP__ = true;
          } catch (e) {}

          const post = (action, payload) => {
            try {
              const handler = (window.webkit && window.webkit.messageHandlers &&
                (window.webkit.messageHandlers.goltreeNative || window.webkit.messageHandlers.GoltreeNativeBridge));
              if (handler) {
                handler.postMessage(Object.assign({ action: action }, payload || {}));
              }
            } catch (e) {}
          };

          if (!window.__GOLTREE_HISTORY_HOOKED__) {
            window.__GOLTREE_HISTORY_HOOKED__ = true;
            const notifyRoute = () => {
              try {
                if (document.documentElement) {
                  document.documentElement.classList.add('goltree-native-app');
                }
                post('routeChanged', { url: window.location.href });
              } catch (e) {}
            };
            const origPush = history.pushState;
            history.pushState = function() {
              const res = origPush.apply(this, arguments);
              notifyRoute();
              return res;
            };
            const origReplace = history.replaceState;
            history.replaceState = function() {
              const res = origReplace.apply(this, arguments);
              notifyRoute();
              return res;
            };
            window.addEventListener('popstate', notifyRoute);
          }

          if (window.GoltreeNative) return;
          window.GoltreeNative = {
            isNativeApp: () => true,
            getAppVersion: () => '\(GoltreeConfig.appVersion)',
            getPlatform: () => 'ios',
            isFcmEnabled: () => \(FirebaseApp.app() != nil ? "true" : "false"),
            getFcmToken: () => window.__goltreeFcmToken || '',
            getTheme: () => window.__goltreeTheme || '\(safeInitialTheme)',
            setTheme: (theme) => {
              const t = theme === 'light' ? 'light' : 'dark';
              window.__goltreeTheme = t;
              post('setTheme', { theme: t });
            },
            showNotification: (id, title, body, url) => {
              post('showNotification', {
                id: String(id || ''),
                title: String(title || 'Goltree'),
                body: String(body || ''),
                url: String(url || '')
              });
              return true;
            },
            saveSnapshot: (dataUrl, fileName) => {
              post('saveSnapshot', { dataUrl: dataUrl || '', fileName: fileName || 'goltree-chart.png' });
              return true;
            },
            isNotificationEnabled: () => window.__goltreeNotifEnabled === true,
            requestNotificationPermission: () => { post('requestNotificationPermission'); return window.__goltreeNotifEnabled === true; },
            openNotificationSettings: () => post('openNotificationSettings'),
            openTerminal: (symbol) => post('openTerminal', { symbol: symbol || '' }),
            openDashboard: () => post('openDashboard'),
            openExternal: (url) => post('openExternal', { url: url || '' }),
            shareText: (title, text, url) => post('shareText', { title: title || '', text: text || '', url: url || '' }),
            isBiometricAvailable: () => \(BiometricAuth.isAvailable() ? "true" : "false"),
            authenticateBiometric: (callbackName) => post('authenticateBiometric', { callbackName: callbackName || '' }),
            vibrate: (ms) => post('vibrate', { ms: Number(ms || 20) })
          };
        })();
        """
        controller.addUserScript(WKUserScript(source: bridgeScript, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        config.userContentController = controller

        let palette = GoltreePalette(isDark: currentTheme != "light")
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.backgroundColor = palette.uiBg
        webView.isOpaque = false
        webView.scrollView.backgroundColor = palette.uiBg
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        let baseUA = (webView.value(forKey: "userAgent") as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        var uaParts: [String] = baseUA.isEmpty ? [] : [baseUA]
        if !baseUA.contains("GoltreeiOS/") {
            uaParts.append("GoltreeiOS/\(GoltreeConfig.appVersion)")
        }
        if !baseUA.contains("GoltreeApp/") {
            uaParts.append("GoltreeApp/\(GoltreeConfig.appVersion)")
        }
        webView.customUserAgent = uaParts.joined(separator: " ")

        let refreshControl = UIRefreshControl()
        refreshControl.tintColor = palette.uiGold
        refreshControl.addTarget(context.coordinator, action: #selector(Coordinator.handleRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refreshControl
        context.coordinator.refreshControl = refreshControl
        context.coordinator.webView = webView

        context.coordinator.progressObserver = webView.observe(\.estimatedProgress, options: [.new]) { wv, _ in
            DispatchQueue.main.async {
                self.progress = wv.estimatedProgress
            }
        }
        context.coordinator.urlObserver = webView.observe(\.url, options: [.new]) { [weak coordinator = context.coordinator] wv, _ in
            DispatchQueue.main.async {
                coordinator?.handleURLUpdated(wv.url)
            }
        }

        context.coordinator.lastReloadTrigger = reloadTrigger
        context.coordinator.startNotificationPoller()
        context.coordinator.refreshNotificationPermissionFlag()
        // Seed .goltree.com gt_theme cookie before the very first request so dark/light renders with zero flash
        GoltreeThemeStore.syncThemeCookie(theme: safeInitialTheme) {
            webView.load(URLRequest(url: initialURL))
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.parent = self
        let palette = GoltreePalette(isDark: currentTheme != "light")
        webView.backgroundColor = palette.uiBg
        webView.scrollView.backgroundColor = palette.uiBg
        context.coordinator.refreshControl?.tintColor = palette.uiGold

        if let target = pendingURL {
            DispatchQueue.main.async {
                self.pendingURL = nil
                self.isOffline = false
                context.coordinator.handleURLUpdated(target)
                webView.load(URLRequest(url: target))
            }
        }
        if context.coordinator.lastReloadTrigger != reloadTrigger {
            context.coordinator.lastReloadTrigger = reloadTrigger
            webView.reload()
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        var parent: GoltreeWebView
        weak var webView: WKWebView?
        weak var refreshControl: UIRefreshControl?
        var progressObserver: NSKeyValueObservation?
        var urlObserver: NSKeyValueObservation?
        var lastReloadTrigger: Int = 0
        private var lastSyncAt: Date = .distantPast
        private var notifTimer: Timer?
        private var isPollingNotifications: Bool = false
        private var activeObserver: NSObjectProtocol?
        private var resignObserver: NSObjectProtocol?

        init(_ parent: GoltreeWebView) {
            self.parent = parent
            super.init()
            activeObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.didBecomeActiveNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                self?.refreshNotificationPermissionFlag()
                self?.startNotificationPoller()
                self?.pollUnreadNotifications()
            }
            resignObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.willResignActiveNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                self?.stopNotificationPoller()
            }
        }

        deinit {
            stopNotificationPoller()
            if let obs = activeObserver { NotificationCenter.default.removeObserver(obs) }
            if let obs = resignObserver { NotificationCenter.default.removeObserver(obs) }
            progressObserver?.invalidate()
            urlObserver?.invalidate()
        }

        func startNotificationPoller() {
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { return }
                self.notifTimer?.invalidate()
                self.notifTimer = Timer.scheduledTimer(withTimeInterval: 6.0, repeats: true) { [weak self] _ in
                    self?.pollUnreadNotifications()
                }
            }
        }

        func stopNotificationPoller() {
            notifTimer?.invalidate()
            notifTimer = nil
        }

        func refreshNotificationPermissionFlag() {
            UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
                let enabled = settings.authorizationStatus == .authorized ||
                    settings.authorizationStatus == .provisional ||
                    settings.authorizationStatus == .ephemeral
                DispatchQueue.main.async {
                    self?.webView?.evaluateJavaScript(
                        "window.__goltreeNotifEnabled = \(enabled ? "true" : "false");",
                        completionHandler: nil
                    )
                }
            }
        }

        private func scheduleLocalBanner(id: String, title: String, body: String, url: String) {
            let cleanId = id.trimmingCharacters(in: .whitespacesAndNewlines)
            let cleanBody = body.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !cleanBody.isEmpty else { return }

            let finalId = cleanId.isEmpty ? "ios-\(Int(Date().timeIntervalSince1970 * 1000))" : cleanId
            guard GoltreeNotificationStore.shared.markSeenIfNew(finalId) else { return }

            let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
            let targetURL = GoltreeNotificationStore.shared.resolveTargetURLString(url)

            let postRequest = {
                let content = UNMutableNotificationContent()
                content.title = cleanTitle.isEmpty ? "Goltree" : cleanTitle
                content.body = cleanBody
                content.sound = .default
                content.userInfo = ["url": targetURL]

                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 0.2, repeats: false)
                let request = UNNotificationRequest(
                    identifier: "goltree-\(finalId)",
                    content: content,
                    trigger: trigger
                )
                UNUserNotificationCenter.current().add(request, withCompletionHandler: nil)
            }

            UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
                switch settings.authorizationStatus {
                case .authorized, .provisional, .ephemeral:
                    postRequest()
                case .notDetermined:
                    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
                        if granted {
                            DispatchQueue.main.async {
                                UIApplication.shared.registerForRemoteNotifications()
                            }
                            self?.refreshNotificationPermissionFlag()
                            postRequest()
                        }
                    }
                default:
                    break
                }
            }
        }

        private func pollUnreadNotifications() {
            if isPollingNotifications { return }
            isPollingNotifications = true

            DispatchQueue.main.async { [weak self] in
                guard let self = self else { return }
                let cookieStore = WKWebsiteDataStore.default().httpCookieStore
                cookieStore.getAllCookies { [weak self] cookies in
                    guard let self = self else { return }
                    let matching = cookies.filter { c in
                        let d = c.domain.lowercased()
                        return d == ".goltree.com" || d == "goltree.com" || d == "dash.goltree.com" || d == ".dash.goltree.com"
                    }
                    let hasSession = matching.contains { c in
                        c.name == "apx_session" && !c.value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    }
                    guard hasSession else {
                        self.isPollingNotifications = false
                        return
                    }

                    if !GoltreeNotificationStore.shared.hasPromptedPostLogin {
                        GoltreeNotificationStore.shared.hasPromptedPostLogin = true
                        self.promptNotificationPermissionIfNotDetermined()
                    }

                    let cookieHeader = matching.map { "\($0.name)=\($0.value)" }.joined(separator: "; ")
                    guard let endpoint = URL(string: "\(GoltreeConfig.baseURL)/api/notifications?unreadOnly=1&limit=15") else {
                        self.isPollingNotifications = false
                        return
                    }

                    var req = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
                    req.httpMethod = "GET"
                    req.setValue(cookieHeader, forHTTPHeaderField: "Cookie")
                    req.setValue("application/json", forHTTPHeaderField: "Accept")
                    req.setValue("no-store", forHTTPHeaderField: "Cache-Control")
                    req.setValue(
                        "GoltreeiOS/\(GoltreeConfig.appVersion) GoltreeApp/\(GoltreeConfig.appVersion)",
                        forHTTPHeaderField: "User-Agent"
                    )

                    URLSession.shared.dataTask(with: req) { [weak self] data, response, _ in
                        defer { self?.isPollingNotifications = false }
                        guard let self = self,
                              let http = response as? HTTPURLResponse,
                              (200...299).contains(http.statusCode),
                              let data = data,
                              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                              let items = json["notifications"] as? [[String: Any]] else {
                            return
                        }

                        let wasSeeded = GoltreeNotificationStore.shared.isSeeded
                        let now = Date()
                        var fresh: [(id: String, title: String, body: String, url: String)] = []

                        for item in items.reversed() {
                            guard let id = item["id"] as? String, !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                                continue
                            }
                            let title = (item["title"] as? String) ?? "Goltree"
                            let body = (item["body"] as? String) ?? ""
                            guard !body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { continue }
                            let link = item["link"] as? String
                            let createdAt = item["createdAt"] as? String

                            if !wasSeeded {
                                if let createdDate = GoltreeNotificationStore.shared.parseIsoDate(createdAt),
                                   now.timeIntervalSince(createdDate) > GoltreeNotificationStore.firstSyncGraceSeconds {
                                    _ = GoltreeNotificationStore.shared.markSeenIfNew(id)
                                    continue
                                }
                            }

                            let targetUrl = GoltreeNotificationStore.shared.resolveTargetURLString(link)
                            fresh.append((id: id, title: title, body: body, url: targetUrl))
                        }

                        if !wasSeeded {
                            GoltreeNotificationStore.shared.isSeeded = true
                        }

                        for item in fresh.suffix(4) {
                            self.scheduleLocalBanner(id: item.id, title: item.title, body: item.body, url: item.url)
                        }
                    }.resume()
                }
            }
        }

        private func promptNotificationPermissionIfNotDetermined() {
            UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
                guard settings.authorizationStatus == .notDetermined else { return }
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
                    if granted {
                        DispatchQueue.main.async {
                            UIApplication.shared.registerForRemoteNotifications()
                        }
                    }
                    self?.refreshNotificationPermissionFlag()
                }
            }
        }

        @objc func handleRefresh(_ sender: UIRefreshControl) {
            webView?.reload()
        }

        func handleURLUpdated(_ url: URL?) {
            guard let url = url else { return }
            if parent.currentURL != url {
                parent.currentURL = url
            }
            updateSwipeState(for: url)
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            let scheme = (url.scheme ?? "").lowercased()
            let host = (url.host ?? "").lowercased()

            if ["about", "blob", "data", "javascript"].contains(scheme) {
                decisionHandler(.allow)
                return
            }

            if ["mailto", "tel", "tg", "whatsapp", "upi", "tez", "phonepe", "paytmmp"].contains(scheme) ||
                host == "t.me" || host == "telegram.me" || host == "wa.me" {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
                decisionHandler(.cancel)
                return
            }

            if navigationAction.targetFrame?.isMainFrame == false {
                decisionHandler(.allow)
                return
            }

            if GoltreeConfig.isInternalHost(host) || GoltreeConfig.isInAppCheckoutHost(host) {
                decisionHandler(.allow)
                return
            }

            if scheme == "http" || scheme == "https" {
                parent.onOpenSafari(url)
                decisionHandler(.cancel)
                return
            }

            UIApplication.shared.open(url, options: [:], completionHandler: nil)
            decisionHandler(.cancel)
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            if let http = navigationResponse.response as? HTTPURLResponse,
               let disp = http.value(forHTTPHeaderField: "Content-Disposition")?.lowercased(),
               disp.contains("attachment"),
               let url = http.url {
                DispatchQueue.main.async {
                    self.parent.onShare([url])
                }
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url {
                let host = (url.host ?? "").lowercased()
                if GoltreeConfig.isInternalHost(host) || GoltreeConfig.isInAppCheckoutHost(host) {
                    webView.load(URLRequest(url: url))
                } else {
                    parent.onOpenSafari(url)
                }
            }
            return nil
        }

        @available(iOS 15.0, *)
        func webView(
            _ webView: WKWebView,
            requestMediaCapturePermissionFor origin: WKSecurityOrigin,
            initiatedByFrame frame: WKFrameInfo,
            type: WKMediaCaptureType,
            decisionHandler: @escaping (WKPermissionDecision) -> Void
        ) {
            guard GoltreeConfig.isInternalHost(origin.host) else {
                decisionHandler(.deny)
                return
            }

            let mediaTypes: [AVMediaType]
            switch type {
            case .camera:
                mediaTypes = [.video]
            case .microphone:
                mediaTypes = [.audio]
            case .cameraAndMicrophone:
                mediaTypes = [.video, .audio]
            @unknown default:
                mediaTypes = [.video]
            }

            let group = DispatchGroup()
            var anyGranted = false

            for mediaType in mediaTypes {
                switch AVCaptureDevice.authorizationStatus(for: mediaType) {
                case .authorized:
                    anyGranted = true
                case .notDetermined:
                    group.enter()
                    AVCaptureDevice.requestAccess(for: mediaType) { granted in
                        if granted { anyGranted = true }
                        group.leave()
                    }
                default:
                    break
                }
            }

            group.notify(queue: .main) {
                decisionHandler(anyGranted ? .grant : .deny)
            }
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            parent.isLoading = true
            parent.isOffline = false
            handleURLUpdated(webView.url)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            parent.isLoading = false
            parent.hasFinishedInitialLoad = true
            refreshControl?.endRefreshing()
            handleURLUpdated(webView.url)
            refreshNotificationPermissionFlag()
            webView.evaluateJavaScript(
                "document.documentElement && document.documentElement.classList.add('goltree-native-app'); window.__GOLTREE_NATIVE_APP__ = true;",
                completionHandler: nil
            )
            if let host = webView.url?.host, GoltreeConfig.isInternalHost(host) {
                webView.evaluateJavaScript("(document.cookie.match(/(?:^|;\\s*)gt_theme=([^;]+)/)||[])[1]||''") { result, _ in
                    guard let raw = (result as? String)?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(),
                          raw == "light" || raw == "dark" else { return }
                    if raw != self.parent.currentTheme {
                        DispatchQueue.main.async {
                            self.parent.onThemeSyncedFromCookie(raw)
                        }
                    }
                }
            }
            syncDeviceWithBackend(webView: webView)
            pollUnreadNotifications()
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handleLoadError(error)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handleLoadError(error)
        }

        private func handleLoadError(_ error: Error) {
            let nsErr = error as NSError
            if nsErr.code == NSURLErrorCancelled { return }
            parent.isLoading = false
            parent.hasFinishedInitialLoad = true
            parent.isOffline = true
            refreshControl?.endRefreshing()
        }

        private func updateSwipeState(for url: URL?) {
            let disable = GoltreeConfig.isNoSwipeURL(url)
            refreshControl?.isEnabled = !disable
            if disable {
                refreshControl?.endRefreshing()
                webView?.scrollView.refreshControl = nil
            } else if let rc = refreshControl, webView?.scrollView.refreshControl == nil {
                webView?.scrollView.refreshControl = rc
            }
        }

        private func syncDeviceWithBackend(webView: WKWebView) {
            guard let host = webView.url?.host, GoltreeConfig.isInternalHost(host) else { return }
            if Date().timeIntervalSince(lastSyncAt) < 20 { return }
            lastSyncAt = Date()

            let token = AppDelegate.fcmToken
            let payload: [String: Any] = [
                "deviceId": AppDelegate.deviceId,
                "fcmToken": token,
                "platform": "ios",
                "appVersion": GoltreeConfig.appVersion,
                "deviceModel": UIDevice.current.model,
                "osVersion": UIDevice.current.systemVersion
            ]
            guard let data = try? JSONSerialization.data(withJSONObject: payload),
                  let json = String(data: data, encoding: .utf8) else { return }
            let escapedToken = token.replacingOccurrences(of: "'", with: "")
            let js = """
            window.__goltreeFcmToken = '\(escapedToken)';
            fetch('\(GoltreeConfig.registerDeviceEndpoint)', {
              method: 'POST', credentials: 'include',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify(\(json))
            }).catch(function(){});
            """
            webView.evaluateJavaScript(js, completionHandler: nil)
        }

        private func saveSnapshotToPhotos(dataUrl: String) {
            let base64Part: String
            if let commaRange = dataUrl.range(of: ",") {
                base64Part = String(dataUrl[commaRange.upperBound...])
            } else {
                base64Part = dataUrl
            }
            guard let imageData = Data(base64Encoded: base64Part, options: .ignoreUnknownCharacters),
                  let image = UIImage(data: imageData) else {
                DispatchQueue.main.async {
                    self.parent.onToast("Could not decode chart snapshot")
                }
                return
            }

            PHPhotoLibrary.requestAuthorization(for: .addOnly) { [weak self] status in
                guard let self = self else { return }
                switch status {
                case .authorized, .limited:
                    DispatchQueue.main.async {
                        UIImageWriteToSavedPhotosAlbum(
                            image,
                            self,
                            #selector(Coordinator.image(_:didFinishSavingWithError:contextInfo:)),
                            nil
                        )
                    }
                default:
                    DispatchQueue.main.async {
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                        self.parent.onToast("Allow Photos access in Settings to save snapshots")
                    }
                }
            }
        }

        @objc private func image(
            _ image: UIImage,
            didFinishSavingWithError error: Error?,
            contextInfo: UnsafeRawPointer?
        ) {
            DispatchQueue.main.async {
                if error == nil {
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                    self.parent.onToast("Chart snapshot saved to Photos")
                } else {
                    UINotificationFeedbackGenerator().notificationOccurred(.error)
                    self.parent.onToast("Failed to save chart snapshot")
                }
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any],
                  let action = body["action"] as? String else { return }

            switch action {
            case "setTheme":
                let raw = (body["theme"] as? String) ?? "dark"
                let normalized = GoltreeThemeStore.normalize(raw)
                webView?.evaluateJavaScript("window.__goltreeTheme = '\(normalized)';", completionHandler: nil)
                DispatchQueue.main.async {
                    self.parent.onThemeChange(normalized)
                }
            case "showNotification":
                let id = (body["id"] as? String) ?? ""
                let title = (body["title"] as? String) ?? "Goltree"
                let msgBody = (body["body"] as? String) ?? ""
                let url = (body["url"] as? String) ?? ""
                scheduleLocalBanner(id: id, title: title, body: msgBody, url: url)
            case "saveSnapshot":
                if let dataUrl = body["dataUrl"] as? String, !dataUrl.isEmpty {
                    saveSnapshotToPhotos(dataUrl: dataUrl)
                }
            case "routeChanged":
                if let raw = body["url"] as? String, let u = URL(string: raw) {
                    DispatchQueue.main.async {
                        self.handleURLUpdated(u)
                    }
                }
            case "vibrate":
                let gen = UIImpactFeedbackGenerator(style: .medium)
                gen.impactOccurred()
            case "openTerminal":
                let sym = (body["symbol"] as? String) ?? ""
                let urlStr = sym.isEmpty
                    ? GoltreeConfig.terminalURL
                    : "\(GoltreeConfig.terminalURL)?symbol=\(sym.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? sym)"
                if let u = URL(string: urlStr) {
                    handleURLUpdated(u)
                    webView?.load(URLRequest(url: u))
                }
            case "openDashboard":
                if let u = URL(string: GoltreeConfig.dashboardURL) {
                    handleURLUpdated(u)
                    webView?.load(URLRequest(url: u))
                }
            case "openExternal":
                if let raw = body["url"] as? String, let u = URL(string: raw) {
                    if ["http", "https"].contains((u.scheme ?? "").lowercased()) {
                        parent.onOpenSafari(u)
                    } else {
                        UIApplication.shared.open(u, options: [:], completionHandler: nil)
                    }
                }
            case "shareText":
                var items: [Any] = []
                if let text = body["text"] as? String, !text.isEmpty { items.append(text) }
                if let raw = body["url"] as? String, let u = URL(string: raw) { items.append(u) }
                if !items.isEmpty { parent.onShare(items) }
            case "requestNotificationPermission":
                UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
                    switch settings.authorizationStatus {
                    case .denied:
                        DispatchQueue.main.async {
                            if let u = URL(string: UIApplication.openSettingsURLString) {
                                UIApplication.shared.open(u, options: [:], completionHandler: nil)
                            }
                        }
                    case .notDetermined:
                        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
                            if granted {
                                DispatchQueue.main.async {
                                    UIApplication.shared.registerForRemoteNotifications()
                                }
                            }
                            self?.refreshNotificationPermissionFlag()
                        }
                    default:
                        DispatchQueue.main.async {
                            UIApplication.shared.registerForRemoteNotifications()
                        }
                        self?.refreshNotificationPermissionFlag()
                    }
                }
            case "openNotificationSettings":
                if let u = URL(string: UIApplication.openSettingsURLString) {
                    UIApplication.shared.open(u, options: [:], completionHandler: nil)
                }
            case "authenticateBiometric":
                let cbRaw = (body["callbackName"] as? String) ?? ""
                let safeCb = cbRaw.replacingOccurrences(of: "[^a-zA-Z0-9_.]", with: "", options: .regularExpression)
                BiometricAuth.authenticate { ok in
                    guard !safeCb.isEmpty else { return }
                    self.webView?.evaluateJavaScript("window['\(safeCb)'] && window['\(safeCb)'](\(ok ? "true" : "false"));", completionHandler: nil)
                }
            default:
                break
            }
        }
    }
}

struct SafariSheet: UIViewControllerRepresentable {
    let url: URL
    var tintColor: UIColor = UIColor(red: 200/255, green: 172/255, blue: 112/255, alpha: 1)

    func makeUIViewController(context: Context) -> SFSafariViewController {
        let vc = SFSafariViewController(url: url)
        vc.preferredControlTintColor = tintColor
        return vc
    }
    func updateUIViewController(_ uiViewController: SFSafariViewController, context: Context) {}
}

struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
