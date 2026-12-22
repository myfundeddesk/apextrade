import SwiftUI
import UIKit

struct SafariItem: Identifiable {
    let id = UUID()
    let url: URL
}

struct ShareItem: Identifiable {
    let id = UUID()
    let items: [Any]
}

struct ContentView: View {
    @EnvironmentObject private var themeStore: GoltreeThemeStore

    @State private var pendingURL: URL?
    @State private var currentURL: URL? = URL(string: GoltreeConfig.dashboardURL)
    @State private var activeTab: GoltreeTab = .dashboard
    @State private var reloadTrigger: Int = 0
    @State private var progress: Double = 0
    @State private var isLoading: Bool = true
    @State private var isOffline: Bool = false
    @State private var isKeyboardVisible: Bool = false
    @State private var hasFinishedInitialLoad: Bool = false
    @State private var safariItem: SafariItem?
    @State private var shareItem: ShareItem?
    @State private var toastMessage: String?
    @State private var toastDismissTask: DispatchWorkItem?

    private var palette: GoltreePalette { themeStore.palette }

    private var shouldShowBottomNav: Bool {
        !GoltreeConfig.shouldHideBottomNav(for: currentURL) && !isKeyboardVisible
    }

    var body: some View {
        ZStack(alignment: .bottom) {
            palette.bg.ignoresSafeArea()

            // Full-bleed WebView so page content scrolls visibly behind the floating glass capsule pill
            ZStack(alignment: .top) {
                if let initial = URL(string: GoltreeConfig.dashboardURL) {
                    GoltreeWebView(
                        initialURL: initial,
                        currentTheme: themeStore.theme,
                        pendingURL: $pendingURL,
                        currentURL: $currentURL,
                        reloadTrigger: $reloadTrigger,
                        progress: $progress,
                        isLoading: $isLoading,
                        isOffline: $isOffline,
                        hasFinishedInitialLoad: $hasFinishedInitialLoad,
                        onThemeChange: { raw in themeStore.setTheme(raw, syncCookie: true) },
                        onThemeSyncedFromCookie: { raw in themeStore.setTheme(raw, syncCookie: false) },
                        onOpenSafari: { url in safariItem = SafariItem(url: url) },
                        onShare: { items in shareItem = ShareItem(items: items) },
                        onToast: { msg in showToast(msg) }
                    )
                }

                // Thin Brushed Champagne-Gold loading indicator
                if isLoading && progress > 0 && progress < 1.0 && hasFinishedInitialLoad {
                    GeometryReader { geo in
                        Rectangle()
                            .fill(palette.gold)
                            .frame(width: max(8, geo.size.width * progress), height: 2)
                            .animation(.easeOut(duration: 0.16), value: progress)
                    }
                    .frame(height: 2)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            // True Floating Translucent Frosted Glass Capsule Pill (NO opaque tray behind or around it)
            if shouldShowBottomNav {
                floatingCapsuleNav
                    .padding(.horizontal, 14)
                    .padding(.bottom, 10)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .zIndex(20)
            }

            // In-app toast banner (e.g., "Chart snapshot saved to Photos")
            if let toast = toastMessage {
                VStack {
                    HStack(spacing: 8) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(palette.gold)
                        Text(toast)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.text)
                            .lineLimit(2)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 11)
                    .background(
                        Capsule()
                            .fill(.ultraThinMaterial)
                            .overlay(Capsule().fill(palette.surface.opacity(themeStore.isDark ? 0.90 : 0.94)))
                    )
                    .overlay(
                        Capsule()
                            .stroke(palette.gold.opacity(0.45), lineWidth: 1)
                    )
                    .shadow(color: .black.opacity(themeStore.isDark ? 0.48 : 0.14), radius: 14, x: 0, y: 6)
                    .padding(.top, 14)
                    .padding(.horizontal, 18)
                    Spacer()
                }
                .transition(.move(edge: .top).combined(with: .opacity))
                .zIndex(50)
            }

            // Offline retry overlay
            if isOffline {
                VStack(spacing: 16) {
                    Image("GoltreeCrest")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 78, height: 78)
                        .opacity(0.75)

                    Text("Connection Interrupted")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundColor(palette.text)

                    Text("Check your mobile data or Wi-Fi connection and tap Retry to reconnect to Goltree.")
                        .font(.system(size: 14))
                        .foregroundColor(palette.muted)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 36)

                    Button(action: {
                        isOffline = false
                        reloadTrigger += 1
                    }) {
                        Text("Retry Connection")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(palette.bg)
                            .padding(.horizontal, 28)
                            .padding(.vertical, 13)
                            .background(palette.gold)
                            .clipShape(Capsule())
                    }
                    .padding(.top, 8)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(palette.bg.ignoresSafeArea())
                .zIndex(30)
            }

            // Matte Obsidian & Brushed Champagne-Gold splash screen
            if !hasFinishedInitialLoad {
                VStack(spacing: 16) {
                    Image("GoltreeCrest")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 112, height: 112)

                    Text("GOLTREE")
                        .font(.system(size: 22, weight: .bold))
                        .tracking(4)
                        .foregroundColor(palette.text)

                    Text("Multi-Asset Trading")
                        .font(.system(size: 12, weight: .medium))
                        .tracking(1.2)
                        .foregroundColor(palette.gold)

                    GoltreeCandlestickLoader(goldColor: palette.gold)
                        .padding(.top, 18)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(palette.bg.ignoresSafeArea())
                .transition(.opacity)
                .zIndex(40)
            }
        }
        .animation(.easeOut(duration: 0.25), value: hasFinishedInitialLoad)
        .animation(.easeOut(duration: 0.22), value: toastMessage)
        .animation(.easeInOut(duration: 0.20), value: shouldShowBottomNav)
        .onChange(of: currentURL) { newURL in
            if !GoltreeConfig.shouldHideBottomNav(for: newURL) {
                activeTab = GoltreeTab.resolve(for: newURL, fallback: activeTab)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .goltreeOpenURL)) { notif in
            if let url = notif.object as? URL {
                currentURL = url
                pendingURL = url
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
            isKeyboardVisible = true
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            isKeyboardVisible = false
        }
        .sheet(item: $safariItem) { item in
            SafariSheet(url: item.url, tintColor: palette.uiGold)
                .ignoresSafeArea()
        }
        .sheet(item: $shareItem) { item in
            ShareSheet(items: item.items)
        }
    }

    private var floatingCapsuleNav: some View {
        let isDark = themeStore.isDark
        return HStack(spacing: 2) {
            ForEach(GoltreeTab.allCases) { tab in
                let isSelected = (activeTab == tab)
                Button(action: {
                    let haptic = UIImpactFeedbackGenerator(style: .light)
                    haptic.impactOccurred()
                    withAnimation(.spring(response: 0.28, dampingFraction: 0.82)) {
                        activeTab = tab
                    }
                    if let target = tab.url {
                        let sameLocation = !isOffline && GoltreeConfig.isSameNormalizedURL(currentURL, target)
                        if !sameLocation {
                            currentURL = target
                            pendingURL = target
                        }
                    }
                }) {
                    VStack(spacing: 2.5) {
                        Image(systemName: tab.systemImage)
                            .font(.system(size: 17, weight: isSelected ? .semibold : .regular))
                            .foregroundColor(isSelected ? palette.gold : palette.muted)

                        Text(tab.title)
                            .font(.system(size: 9.5, weight: isSelected ? .bold : .medium))
                            .foregroundColor(isSelected ? palette.gold : palette.muted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.82)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(
                        Capsule()
                            .fill(isSelected ? palette.gold.opacity(isDark ? 0.16 : 0.13) : Color.clear)
                    )
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 5)
        .frame(height: 60)
        .background(
            Capsule()
                .fill(.ultraThinMaterial)
                .overlay(
                    Capsule()
                        .fill(palette.surface.opacity(isDark ? 0.74 : 0.82))
                )
        )
        .overlay(
            Capsule()
                .stroke(palette.gold.opacity(isDark ? 0.30 : 0.24), lineWidth: 1)
        )
        .shadow(color: Color.black.opacity(isDark ? 0.45 : 0.12), radius: 18, x: 0, y: 8)
    }

    private func showToast(_ message: String) {
        toastDismissTask?.cancel()
        toastMessage = message
        let task = DispatchWorkItem {
            toastMessage = nil
        }
        toastDismissTask = task
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.8, execute: task)
    }
}

private struct GoltreeCandlestickLoader: View {
    let goldColor: Color
    private let emeraldColor = Color(red: 16/255, green: 185/255, blue: 129/255)
    @State private var pulsing: Bool = false

    private struct CandleSpec {
        let totalHeight: CGFloat
        let bodyHeight: CGFloat
        let isEmerald: Bool
        let delay: Double
    }

    private let specs: [CandleSpec] = [
        CandleSpec(totalHeight: 30, bodyHeight: 18, isEmerald: false, delay: 0.00),
        CandleSpec(totalHeight: 40, bodyHeight: 24, isEmerald: true,  delay: 0.13),
        CandleSpec(totalHeight: 34, bodyHeight: 20, isEmerald: false, delay: 0.26),
        CandleSpec(totalHeight: 44, bodyHeight: 28, isEmerald: true,  delay: 0.39),
    ]

    var body: some View {
        HStack(alignment: .bottom, spacing: 8) {
            ForEach(0..<specs.count, id: \.self) { index in
                let spec = specs[index]
                let fill = spec.isEmerald ? emeraldColor : goldColor
                ZStack {
                    RoundedRectangle(cornerRadius: 1)
                        .fill(fill.opacity(0.50))
                        .frame(width: 2, height: spec.totalHeight)

                    RoundedRectangle(cornerRadius: 3)
                        .fill(fill)
                        .frame(width: 8, height: spec.bodyHeight)
                }
                .frame(width: 10, height: spec.totalHeight)
                .scaleEffect(y: pulsing ? 1.0 : 0.44, anchor: .bottom)
                .opacity(pulsing ? 1.0 : 0.52)
                .animation(
                    .easeInOut(duration: 0.62)
                        .repeatForever(autoreverses: true)
                        .delay(spec.delay),
                    value: pulsing
                )
            }
        }
        .frame(height: 46, alignment: .bottom)
        .onAppear {
            pulsing = true
        }
    }
}
