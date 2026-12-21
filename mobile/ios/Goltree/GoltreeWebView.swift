import SwiftUI
import WebKit
import SafariServices
import UserNotifications
import FirebaseCore

struct GoltreeWebView: UIViewRepresentable {
    let initialURL: URL
    @Binding var pendingURL: URL?
    @Binding var reloadTrigger: Int
    @Binding var progress: Double
    @Binding var isLoading: Bool
    @Binding var isOffline: Bool
    @Binding var hasFinishedInitialLoad: Bool

    var onOpenSafari: (URL) -> Void
    var onShare: ([Any]) -> Void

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
        controller.add(context.coordinator, name: "GoltreeNativeBridge")

        let bridgeScript = """
        (function() {
          if (window.GoltreeNative) return;
          const post = (action, payload) => {
            try {
              window.webkit.messageHandlers.GoltreeNativeBridge.postMessage(
                Object.assign({ action: action }, payload || {})
              );
            } catch (e) {}
          };
          window.GoltreeNative = {
            getAppVersion: () => '\(GoltreeConfig.appVersion)',
            getPlatform: () => 'ios',
            isFcmEnabled: () => \(FirebaseApp.app() != nil ? "true" : "false"),
            getFcmToken: () => window.__goltreeFcmToken || '',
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

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.backgroundColor = UIColor(named: "SplashBackground") ?? UIColor(red: 0.047, green: 0.047, blue: 0.055, alpha: 1)
        webView.isOpaque = false
        webView.scrollView.backgroundColor = webView.backgroundColor
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.customUserAgent = "\(webView.value(forKey: "userAgent") as? String ?? "") GoltreeiOS/\(GoltreeConfig.appVersion)"

        let refreshControl = UIRefreshControl()
        refreshControl.tintColor = UIColor(red: 0.76, green: 0.655, blue: 0.45, alpha: 1)
        refreshControl.addTarget(context.coordinator, action: #selector(Coordinator.handleRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refreshControl
        context.coordinator.refreshControl = refreshControl
        context.coordinator.webView = webView

        context.coordinator.progressObserver = webView.observe(\.estimatedProgress, options: [.new]) { wv, _ in
            DispatchQueue.main.async {
                self.progress = wv.estimatedProgress
            }
        }

        context.coordinator.lastReloadTrigger = reloadTrigger
        webView.load(URLRequest(url: initialURL))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.parent = self
        if let target = pendingURL {
            DispatchQueue.main.async {
                self.pendingURL = nil
                self.isOffline = false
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
        var lastReloadTrigger: Int = 0
        private var lastSyncAt: Date = .distantPast

        init(_ parent: GoltreeWebView) {
            self.parent = parent
        }

        deinit {
            progressObserver?.invalidate()
        }

        @objc func handleRefresh(_ sender: UIRefreshControl) {
            webView?.reload()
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

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            parent.isLoading = true
            parent.isOffline = false
            updateSwipeState(for: webView.url)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            parent.isLoading = false
            parent.hasFinishedInitialLoad = true
            refreshControl?.endRefreshing()
            updateSwipeState(for: webView.url)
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

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any],
                  let action = body["action"] as? String else { return }

            switch action {
            case "vibrate":
                let gen = UIImpactFeedbackGenerator(style: .medium)
                gen.impactOccurred()
            case "openTerminal":
                let sym = (body["symbol"] as? String) ?? ""
                let urlStr = sym.isEmpty
                    ? GoltreeConfig.terminalURL
                    : "\(GoltreeConfig.terminalURL)/?symbol=\(sym.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? sym)"
                if let u = URL(string: urlStr) {
                    webView?.load(URLRequest(url: u))
                }
            case "openDashboard":
                if let u = URL(string: GoltreeConfig.dashboardURL) {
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
    func makeUIViewController(context: Context) -> SFSafariViewController {
        let vc = SFSafariViewController(url: url)
        vc.preferredControlTintColor = UIColor(red: 0.76, green: 0.655, blue: 0.45, alpha: 1)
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
