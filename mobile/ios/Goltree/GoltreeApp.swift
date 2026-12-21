import SwiftUI

extension Notification.Name {
    static let goltreeOpenURL = Notification.Name("goltreeOpenURL")
    static let goltreeFcmTokenUpdated = Notification.Name("goltreeFcmTokenUpdated")
}

enum GoltreeTab: String, CaseIterable, Identifiable {
    case dashboard
    case chart
    case markets
    case wallet
    case account

    var id: String { rawValue }

    var title: String {
        switch self {
        case .dashboard: return "Dashboard"
        case .chart: return "TV Chart"
        case .markets: return "Markets"
        case .wallet: return "Wallet"
        case .account: return "Account"
        }
    }

    var systemImage: String {
        switch self {
        case .dashboard: return "square.grid.2x2.fill"
        case .chart: return "chart.xyaxis.line"
        case .markets: return "chart.bar.xaxis"
        case .wallet: return "creditcard.fill"
        case .account: return "person.crop.circle.fill"
        }
    }

    var urlString: String {
        switch self {
        case .dashboard: return GoltreeConfig.dashboardURL
        case .chart: return GoltreeConfig.terminalURL
        case .markets: return GoltreeConfig.marketsURL
        case .wallet: return GoltreeConfig.walletURL
        case .account: return GoltreeConfig.accountURL
        }
    }

    var url: URL? { URL(string: urlString) }

    static func resolve(for url: URL?, fallback: GoltreeTab = .dashboard) -> GoltreeTab {
        guard let url = url else { return fallback }
        let host = (url.host ?? "").lowercased()
        let path = url.path.lowercased()

        if host.contains("tv.goltree.com") || path.contains("/webtrading") {
            return .chart
        }
        if path.contains("/pa/payments") || path.contains("/wallet") || path.contains("/deposit") || path.contains("/withdraw") {
            return .wallet
        }
        if path.contains("/pa/insights") || path.contains("/signals") || path.contains("/markets") {
            return .markets
        }
        if path.contains("/pa/settings") || path.contains("/security") || path.contains("/profile") || path.contains("/kyc") {
            return .account
        }
        if path.contains("/pa/trading") || path.hasPrefix("/pa") {
            return .dashboard
        }
        return fallback
    }
}

enum GoltreeConfig {
    static let baseURL = "https://dash.goltree.com"
    static let dashboardURL = "https://dash.goltree.com/pa/trading/accounts"
    static let terminalURL = "https://tv.goltree.com/"
    static let marketsURL = "https://dash.goltree.com/pa/insights/signals"
    static let walletURL = "https://dash.goltree.com/pa/payments/deposit"
    static let accountURL = "https://dash.goltree.com/pa/settings/security"
    static let marketingURL = "https://goltree.com"
    static let registerDeviceEndpoint = "https://dash.goltree.com/api/mobile/register-device"
    static let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "2.0.0"

    static func isInternalHost(_ host: String) -> Bool {
        let h = host.lowercased()
        return h == "goltree.com" || h.hasSuffix(".goltree.com")
    }

    static func isInAppCheckoutHost(_ host: String) -> Bool {
        let h = host.lowercased()
        return h == "checkout.stripe.com" || h.hasSuffix(".stripe.com")
    }

    static func isNoSwipeURL(_ url: URL?) -> Bool {
        guard let str = url?.absoluteString.lowercased() else { return false }
        return str.contains("tv.goltree.com") || str.contains("/webtrading")
    }

    static func shouldHideBottomNav(for url: URL?) -> Bool {
        guard let path = url?.path.lowercased() else { return false }
        return path == "/login" || path.hasPrefix("/login/") ||
            path == "/register" || path.hasPrefix("/register/") ||
            path.hasPrefix("/auth/login") || path.hasPrefix("/auth/register") ||
            path.hasPrefix("/forgot-password") || path.hasPrefix("/reset-password")
    }

    static func resolveURL(from raw: String?) -> URL? {
        guard let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        if trimmed.hasPrefix("https://"), let u = URL(string: trimmed), let host = u.host, isInternalHost(host) {
            return u
        }
        if trimmed.hasPrefix("/") {
            return URL(string: baseURL + trimmed)
        }
        if let u = URL(string: trimmed), u.scheme?.lowercased() == "goltree" {
            let host = (u.host ?? "").lowercased()
            let comps = URLComponents(url: u, resolvingAgainstBaseURL: false)
            switch host {
            case "terminal":
                var target = URLComponents(string: terminalURL)
                var items: [URLQueryItem] = []
                if let sym = comps?.queryItems?.first(where: { $0.name == "symbol" })?.value, !sym.isEmpty {
                    items.append(URLQueryItem(name: "symbol", value: sym))
                }
                if let acc = comps?.queryItems?.first(where: { $0.name == "accountId" })?.value, !acc.isEmpty {
                    items.append(URLQueryItem(name: "accountId", value: acc))
                }
                if !items.isEmpty { target?.queryItems = items }
                return target?.url
            case "dashboard":
                return URL(string: dashboardURL)
            case "open":
                if let urlParam = comps?.queryItems?.first(where: { $0.name == "url" })?.value,
                   let parsed = URL(string: urlParam),
                   parsed.scheme?.lowercased() == "https",
                   let pHost = parsed.host,
                   isInternalHost(pHost) {
                    return parsed
                }
                return URL(string: dashboardURL)
            default:
                return nil
            }
        }
        return nil
    }
}

@main
struct GoltreeApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
                .onOpenURL { url in
                    if let resolved = GoltreeConfig.resolveURL(from: url.absoluteString) {
                        NotificationCenter.default.post(name: .goltreeOpenURL, object: resolved)
                    }
                }
        }
    }
}
