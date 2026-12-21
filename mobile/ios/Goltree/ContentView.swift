import SwiftUI

struct SafariItem: Identifiable {
    let id = UUID()
    let url: URL
}

struct ShareItem: Identifiable {
    let id = UUID()
    let items: [Any]
}

struct ContentView: View {
    @State private var pendingURL: URL?
    @State private var currentURL: URL? = URL(string: GoltreeConfig.dashboardURL)
    @State private var activeTab: GoltreeTab = .dashboard
    @State private var reloadTrigger: Int = 0
    @State private var progress: Double = 0
    @State private var isLoading: Bool = true
    @State private var isOffline: Bool = false
    @State private var hasFinishedInitialLoad: Bool = false
    @State private var safariItem: SafariItem?
    @State private var shareItem: ShareItem?
    @State private var toastMessage: String?
    @State private var toastDismissTask: DispatchWorkItem?

    private let obsidian = Color(red: 12/255, green: 12/255, blue: 14/255)
    private let navSurface = Color(red: 20/255, green: 20/255, blue: 24/255)
    private let navBorder = Color(red: 35/255, green: 35/255, blue: 42/255)
    private let gold = Color(red: 194/255, green: 167/255, blue: 115/255)
    private let muted = Color(red: 140/255, green: 138/255, blue: 131/255)

    private var shouldShowBottomNav: Bool {
        !GoltreeConfig.shouldHideBottomNav(for: currentURL)
    }

    var body: some View {
        ZStack(alignment: .top) {
            obsidian.ignoresSafeArea()

            VStack(spacing: 0) {
                ZStack(alignment: .top) {
                    if let initial = URL(string: GoltreeConfig.dashboardURL) {
                        GoltreeWebView(
                            initialURL: initial,
                            pendingURL: $pendingURL,
                            currentURL: $currentURL,
                            reloadTrigger: $reloadTrigger,
                            progress: $progress,
                            isLoading: $isLoading,
                            isOffline: $isOffline,
                            hasFinishedInitialLoad: $hasFinishedInitialLoad,
                            onOpenSafari: { url in safariItem = SafariItem(url: url) },
                            onShare: { items in shareItem = ShareItem(items: items) },
                            onToast: { msg in showToast(msg) }
                        )
                    }

                    // Thin matte gold loading indicator
                    if isLoading && progress > 0 && progress < 1.0 && hasFinishedInitialLoad {
                        GeometryReader { geo in
                            Rectangle()
                                .fill(gold)
                                .frame(width: max(8, geo.size.width * progress), height: 2)
                                .animation(.easeOut(duration: 0.16), value: progress)
                        }
                        .frame(height: 2)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)

                // Matte Obsidian-Gold Native Bottom Tab Bar
                if shouldShowBottomNav {
                    VStack(spacing: 0) {
                        Rectangle()
                            .fill(navBorder)
                            .frame(height: 1)

                        HStack(spacing: 0) {
                            ForEach(GoltreeTab.allCases) { tab in
                                let isSelected = (activeTab == tab)
                                Button(action: {
                                    let haptic = UIImpactFeedbackGenerator(style: .light)
                                    haptic.impactOccurred()
                                    activeTab = tab
                                    if let target = tab.url {
                                        currentURL = target
                                        pendingURL = target
                                    }
                                }) {
                                    VStack(spacing: 3) {
                                        Rectangle()
                                            .fill(isSelected ? gold : Color.clear)
                                            .frame(width: 24, height: 2)
                                            .cornerRadius(1)

                                        Image(systemName: tab.systemImage)
                                            .font(.system(size: 18, weight: isSelected ? .semibold : .regular))
                                            .foregroundColor(isSelected ? gold : muted)
                                            .padding(.top, 5)

                                        Text(tab.title)
                                            .font(.system(size: 10, weight: isSelected ? .bold : .medium))
                                            .foregroundColor(isSelected ? gold : muted)
                                            .lineLimit(1)
                                            .minimumScaleFactor(0.85)
                                    }
                                    .frame(maxWidth: .infinity)
                                    .padding(.bottom, 6)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal, 4)
                        .background(navSurface)
                    }
                    .background(navSurface.ignoresSafeArea(edges: .bottom))
                }
            }

            // In-app toast banner (e.g., "Chart snapshot saved to Photos")
            if let toast = toastMessage {
                VStack {
                    HStack(spacing: 8) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(gold)
                        Text(toast)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(.white)
                            .lineLimit(2)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 11)
                    .background(navSurface.opacity(0.96))
                    .overlay(
                        RoundedRectangle(cornerRadius: 14)
                            .stroke(gold.opacity(0.45), lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .shadow(color: .black.opacity(0.45), radius: 12, x: 0, y: 6)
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
                        .foregroundColor(.white)

                    Text("Check your mobile data or Wi-Fi connection and tap Retry to reconnect to Goltree.")
                        .font(.system(size: 14))
                        .foregroundColor(muted)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 36)

                    Button(action: {
                        isOffline = false
                        reloadTrigger += 1
                    }) {
                        Text("Retry Connection")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(obsidian)
                            .padding(.horizontal, 28)
                            .padding(.vertical, 13)
                            .background(gold)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                    .padding(.top, 8)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(obsidian.ignoresSafeArea())
            }

            // Matte obsidian-gold splash screen
            if !hasFinishedInitialLoad {
                VStack(spacing: 16) {
                    Image("GoltreeCrest")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 112, height: 112)

                    Text("GOLTREE")
                        .font(.system(size: 22, weight: .bold))
                        .tracking(4)
                        .foregroundColor(.white)

                    Text("Multi-Asset Trading")
                        .font(.system(size: 12, weight: .medium))
                        .tracking(1.2)
                        .foregroundColor(gold)

                    ProgressView()
                        .tint(gold)
                        .scaleEffect(1.05)
                        .padding(.top, 18)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(obsidian.ignoresSafeArea())
                .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.25), value: hasFinishedInitialLoad)
        .animation(.easeOut(duration: 0.22), value: toastMessage)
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
        .sheet(item: $safariItem) { item in
            SafariSheet(url: item.url)
                .ignoresSafeArea()
        }
        .sheet(item: $shareItem) { item in
            ShareSheet(items: item.items)
        }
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
