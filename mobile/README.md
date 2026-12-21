# Goltree Mobile Apps (Android & iOS)

Native Android (**Kotlin**) and iOS (**SwiftUI + WKWebView**) trading apps for **Goltree** (`com.goltree.app`), pre-configured with Firebase Cloud Messaging (`device-streaming-6a634db7`).

Both apps share a single cross-subdomain cookie session across `https://goltree.com`, `https://dash.goltree.com`, and `https://tv.goltree.com`, automatically disable pull-to-refresh on the TradingView terminal so chart gestures stay smooth, support KYC camera/file uploads, CSV trade history downloads, biometrics (Fingerprint / Face ID), deep links, and register device push tokens with `POST https://dash.goltree.com/api/mobile/register-device`.

---

## Android (`mobile/android`)

- **Package**: `com.goltree.app`
- **Firebase**: `mobile/android/app/google-services.json` (filtered to `com.goltree.app`, App ID `1:691326351795:android:629791ad7f7597b2eb73c6`)
- **Signed Release APK**: `mobile/android/releases/Goltree-v1.0.0.apk` (gitignored; signing keystore saved locally at `mobile/android/keystore/goltree-release.jks` + `mobile/android/keystore.properties` — **back up both files safely!**)
- **App Links verification**: `public/.well-known/assetlinks.json` is pre-populated with the exact SHA-256 fingerprint of `goltree-release.jks`.

### Rebuild APK locally
```powershell
cd mobile\android
# Set ANDROID_HOME to your Android SDK path, then run Gradle 8.9:
gradle assembleRelease
```

---

## iOS (`mobile/ios`)

- **Bundle ID**: `com.goltree.app`
- **Firebase**: `mobile/ios/Goltree/GoogleService-Info.plist` (App ID `1:691326351795:ios:71eaa8fc65c9ce5feb73c6`)
- **Project Generator**: `mobile/ios/project.yml` (zero-Ruby **XcodeGen** spec linking `firebase-ios-sdk` `FirebaseCore` & `FirebaseMessaging` via Swift Package Manager with `-ObjC` linker flag)
- **Icons**: Full App Store RGB `Assets.xcassets/AppIcon.appiconset` (zero alpha channel, including `1024×1024`) + `GoltreeCrest` splash assets.
- **GitHub Actions macOS Build**: `.github/workflows/build-ios.yml` compiles `Goltree-unsigned-v1.0.0.ipa` (or Simulator `.app.zip`) on `macos-15`.

> **Note**: Apple's compiler (`xcodebuild`) only runs on macOS. You can either:
> 1. Trigger **Actions → Build Goltree iOS App (.ipa)** on GitHub to download `Goltree-unsigned-v1.0.0.ipa` (sideload with AltStore / Sideloadly or re-sign for TestFlight), **OR**
> 2. Open on a Mac:
>    ```bash
>    brew install xcodegen
>    cd mobile/ios
>    xcodegen generate
>    open Goltree.xcodeproj
>    ```
>    Select your Apple Developer Team under **Signing & Capabilities**, then Archive → Distribute to TestFlight / App Store.

### Final iOS Checklist (in Apple Developer & Firebase)
1. Replace `REPLACE_WITH_APPLE_TEAM_ID` in `public/.well-known/apple-app-site-association` with your 10-character Apple Team ID (for Universal Links).
2. In **Firebase Console → Project Settings → Cloud Messaging → Apple app configuration**, upload your APNs Authentication Key (`.p8`) so iOS remote push notifications deliver.
