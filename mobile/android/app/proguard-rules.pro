-keepclassmembers class com.goltree.app.MainActivity$GoltreeJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.goltree.app.GoltreeNotificationWorker { *; }
-keepattributes *Annotation*
-keepattributes Signature
-dontwarn com.google.firebase.**
-dontwarn androidx.biometric.**
