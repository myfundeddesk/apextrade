import SwiftUI
import WebKit
import SafariServices
import UserNotifications
import Photos
import FirebaseCore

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
            saveSnapshot: (dataUrl, fileName) => {
              post('saveSnapshot', { dataUrl: dataUrl || '', fileName: fileName || 'goltree-chart.png' });
              return true;
            },
            requestNotificationPermission: () => { post('requestNotificationPermission'); return true; },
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

        init(_ parent: GoltreeWebView) {
            self.parent = parent
        }

        deinit {
            progressObserver?.invalidate()
            urlObserver?.invalidate()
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
            if GoltreeConfig.isInternalHost(origin.host) {
                decisionHandler(.grant)
            } else {
                decisionHandler(.deny)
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
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
                    if granted {
                        DispatchQueue.main.async {
                            UIApplication.shared.registerForRemoteNotifications()
                        }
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
