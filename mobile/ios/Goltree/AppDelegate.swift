import UIKit
import UserNotifications
import FirebaseCore
import FirebaseMessaging

class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate, MessagingDelegate {

    static var deviceId: String {
        let key = "goltree_device_id"
        if let existing = UserDefaults.standard.string(forKey: key), !existing.isEmpty {
            return existing
        }
        let created = UUID().uuidString
        UserDefaults.standard.set(created, forKey: key)
        return created
    }

    static var fcmToken: String {
        get { UserDefaults.standard.string(forKey: "goltree_fcm_token") ?? "" }
        set { UserDefaults.standard.set(newValue, forKey: "goltree_fcm_token") }
    }

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
            FirebaseApp.configure()
            Messaging.messaging().delegate = self
        }

        UNUserNotificationCenter.current().delegate = self
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
            if granted {
                DispatchQueue.main.async {
                    application.registerForRemoteNotifications()
                }
            }
        }

        if let remoteNotif = launchOptions?[.remoteNotification] as? [AnyHashable: Any] {
            handlePushPayload(remoteNotif)
        }
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        if FirebaseApp.app() != nil {
            Messaging.messaging().apnsToken = deviceToken
        }
    }

    func messaging(_ messaging: Messaging, didReceiveRegistrationToken fcmToken: String?) {
        guard let token = fcmToken, !token.isEmpty else { return }
        AppDelegate.fcmToken = token
        NotificationCenter.default.post(name: .goltreeFcmTokenUpdated, object: token)
        messaging.subscribe(toTopic: "goltree_traders") { _ in }
        AppDelegate.registerDeviceDirect(fcmToken: token)
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .list, .sound, .badge])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        handlePushPayload(response.notification.request.content.userInfo)
        completionHandler()
    }

    private func handlePushPayload(_ userInfo: [AnyHashable: Any]) {
        let raw = (userInfo["url"] as? String) ?? (userInfo["link"] as? String) ?? (userInfo["push_url"] as? String)
        if let resolved = GoltreeConfig.resolveURL(from: raw) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                NotificationCenter.default.post(name: .goltreeOpenURL, object: resolved)
            }
        }
    }

    static func registerDeviceDirect(fcmToken: String) {
        guard let url = URL(string: GoltreeConfig.registerDeviceEndpoint) else { return }
        let payload: [String: Any] = [
            "deviceId": deviceId,
            "fcmToken": fcmToken,
            "platform": "ios",
            "appVersion": GoltreeConfig.appVersion,
            "deviceModel": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion
        ]
        guard let body = try? JSONSerialization.data(withJSONObject: payload) else { return }

        var request = URLRequest(url: url, timeoutInterval: 10)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("GoltreeiOS/\(GoltreeConfig.appVersion) GoltreeApp/\(GoltreeConfig.appVersion)", forHTTPHeaderField: "User-Agent")
        request.httpBody = body
        URLSession.shared.dataTask(with: request).resume()
    }
}
