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
    @State private var reloadTrigger: Int = 0
    @State private var progress: Double = 0
    @State private var isLoading: Bool = true
    @State private var isOffline: Bool = false
    @State private var hasFinishedInitialLoad: Bool = false
    @State private var safariItem: SafariItem?
    @State private var shareItem: ShareItem?

    private let obsidian = Color(red: 12/255, green: 12/255, blue: 14/255)
    private let gold = Color(red: 194/255, green: 167/255, blue: 115/255)
    private let muted = Color(red: 141/255, green: 138/255, blue: 130/255)

    var body: some View {
        ZStack(alignment: .top) {
            obsidian.ignoresSafeArea()

            if let initial = URL(string: GoltreeConfig.dashboardURL) {
                GoltreeWebView(
                    initialURL: initial,
                    pendingURL: $pendingURL,
                    reloadTrigger: $reloadTrigger,
                    progress: $progress,
                    isLoading: $isLoading,
                    isOffline: $isOffline,
                    hasFinishedInitialLoad: $hasFinishedInitialLoad,
                    onOpenSafari: { url in safariItem = SafariItem(url: url) },
                    onShare: { items in shareItem = ShareItem(items: items) }
                )
                .ignoresSafeArea(edges: .bottom)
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
        .onReceive(NotificationCenter.default.publisher(for: .goltreeOpenURL)) { notif in
            if let url = notif.object as? URL {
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
}
