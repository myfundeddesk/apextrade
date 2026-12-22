import SwiftUI
import UIKit
import WebKit

extension Notification.Name {
    static let goltreeOpenURL = Notification.Name("goltreeOpenURL")
    static let goltreeFcmTokenUpdated = Notification.Name("goltreeFcmTokenUpdated")
}

struct GoltreePalette {
    let isDark: Bool

    var bg: Color {
        isDark
            ? Color(red: 10/255, green: 10/255, blue: 12/255)   // #0A0A0C Matte Obsidian
            : Color(red: 243/255, green: 241/255, blue: 236/255) // #F3F1EC Warm Alabaster
    }

    var surface: Color {
        isDark
            ? Color(red: 19/255, green: 19/255, blue: 23/255)   // #131317 Obsidian Surface
            : Color(red: 252/255, green: 251/255, blue: 250/255) // #FCFBFA Alabaster Surface
    }

    var gold: Color {
        isDark
            ? Color(red: 200/255, green: 172/255, blue: 112/255) // #C8AC70 Champagne Gold
            : Color(red: 148/255, green: 120/255, blue: 64/255)  // #947840 Antique Gold
    }

    var text: Color {
        isDark
            ? Color(red: 244/255, green: 242/255, blue: 236/255) // #F4F2EC
            : Color(red: 22/255, green: 22/255, blue: 26/255)    // #16161A
    }

    var muted: Color {
        isDark
            ? Color(red: 150/255, green: 147/255, blue: 139/255) // #96938B
            : Color(red: 110/255, green: 106/255, blue: 97/255)  // #6E6A61
    }

    var uiBg: UIColor {
        isDark
            ? UIColor(red: 10/255, green: 10/255, blue: 12/255, alpha: 1)
            : UIColor(red: 243/255, green: 241/255, blue: 236/255, alpha: 1)
    }

    var uiGold: UIColor {
        isDark
            ? UIColor(red: 200/255, green: 172/255, blue: 112/255, alpha: 1)
            : UIColor(red: 148/255, green: 120/255, blue: 64/255, alpha: 1)
    }
}

final class GoltreeThemeStore: ObservableObject {
    private static let defaultsKey = "gt_theme"

    @Published private(set) var theme: String

    var isDark: Bool { theme != "light" }
    var colorScheme: ColorScheme { isDark ? .dark : .light }
    var palette: GoltreePalette { GoltreePalette(isDark: isDark) }

    init() {
        let saved = UserDefaults.standard.string(forKey: Self.defaultsKey)
        self.theme = Self.normalize(saved)
    }

    static func normalize(_ raw: String?) -> String {
        let value = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        switch value {
        case "light":
            return "light"
        case "system":
            let style = UIScreen.main.traitCollection.userInterfaceStyle
            return style == .light ? "light" : "dark"
        default:
            return "dark"
        }
    }

    func setTheme(_ raw: String, syncCookie: Bool = true) {
        let normalized = Self.normalize(raw)
        UserDefaults.standard.set(normalized, forKey: Self.defaultsKey)
        if theme != normalized {
            withAnimation(.easeInOut(duration: 0.2)) {
                theme = normalized
            }
        }
        if syncCookie {
            Self.syncThemeCookie(theme: normalized)
        }
    }

    static func syncThemeCookie(theme: String, completion: (() -> Void)? = nil) {
        let normalized = normalize(theme)
        let store = WKWebsiteDataStore.default().httpCookieStore
        let expires = Date().addingTimeInterval(60 * 60 * 24 * 365)

        var props: [HTTPCookiePropertyKey: Any] = [
            .domain: ".goltree.com",
            .path: "/",
            .name: "gt_theme",
            .value: normalized,
            .secure: "TRUE",
            .expires: expires,
            .sameSitePolicy: HTTPCookieStringPolicy.sameSiteLax
        ]
        // Ensure maximumAge is also set cleanly for persistent storage
        props[.maximumAge] = "31536000"

        store.getAllCookies { cookies in
            let group = DispatchGroup()
            for cookie in cookies {
                let d = cookie.domain.lowercased()
                let isLegacy = cookie.name == "gt_theme_v2" && (d == "goltree.com" || d.hasSuffix(".goltree.com"))
                let isHostOnlyTheme = cookie.name == "gt_theme" && d != ".goltree.com" && (d == "goltree.com" || d.hasSuffix(".goltree.com"))
                if isLegacy || isHostOnlyTheme {
                    group.enter()
                    store.delete(cookie) { group.leave() }
                }
            }
            if let canonical = HTTPCookie(properties: props) {
                group.enter()
                store.setCookie(canonical) { group.leave() }
            }
            group.notify(queue: .main) {
                completion?()
            }
        }
    }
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
    static let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "2.3.0"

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
        guard let url = url else { return false }
        let host = (url.host ?? "").lowercased()
        let path = url.path.lowercased()
        return host == "tv.goltree.com" || host.hasSuffix(".tv.goltree.com") ||
            path.contains("/webtrading") ||
            path == "/login" || path.hasPrefix("/login/") ||
            path == "/register" || path.hasPrefix("/register/") ||
            path.hasPrefix("/auth/login") || path.hasPrefix("/auth/register") ||
            path.hasPrefix("/forgot-password") || path.hasPrefix("/reset-password")
    }

    static func isSameNormalizedURL(_ lhs: URL?, _ rhs: URL?) -> Bool {
        guard let a = lhs, let b = rhs else { return false }
        let ha = (a.host ?? "").lowercased()
        let hb = (b.host ?? "").lowercased()
        let pa = a.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let pb = b.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        return ha == hb && pa == pb
    }

    static func resolveURL(from raw: String?) -> URL? {
        guard let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        if trimmed.hasPrefix("https://"), let u = URL(string: trimmed), let host = u.host, isInternalHost(host) {
            return u
        }
        if trimmed.hasPrefix("/") {
            let lower = trimmed.lowercased()
            if lower == "/webtrading" || lower.hasPrefix("/webtrading?") || lower.hasPrefix("/webtrading/") {
                return URL(string: "https://tv.goltree.com" + trimmed)
            }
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
    @StateObject private var themeStore = GoltreeThemeStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(themeStore)
                .preferredColorScheme(themeStore.colorScheme)
                .onOpenURL { url in
                    if let resolved = GoltreeConfig.resolveURL(from: url.absoluteString) {
                        NotificationCenter.default.post(name: .goltreeOpenURL, object: resolved)
                    }
                }
        }
    }
}
