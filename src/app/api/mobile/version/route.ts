import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  return ok({
    app: 'Goltree',
    bundleId: 'com.goltree.app',
    version: '2.3.0',
    build: 5,
    androidDownloadUrl: '/downloads/Goltree-v2.3.0.apk',
    android: {
      latestVersion: '2.3.0',
      versionCode: 5,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadUrl: 'https://goltree.com/downloads/Goltree-v2.3.0.apk',
      fileSizeBytes: 1767332,
      sha256: '1F:04:24:7D:36:D1:E7:C1:0D:77:BF:16:A0:A7:99:67:9D:DA:8E:88:75:BD:03:32:7C:21:BD:15:C1:0B:40:39',
      fileSha256: '3D620E450E37FBC39FA39BD993A621A963BB93FF47D27F0B24CE1123A665C195',
      releaseNotes:
        'v2.3.0: Live mobile notifications across foreground, minimized, and background states (6s native poller + WorkManager 15-min background sync + deduplicated JS bridge + FCM), on-demand runtime permissions for notifications, camera/mic, KYC photos & snapshots, refined translucent frosted floating capsule nav, and animated 4-bar golden candlestick splash loader.',
    },
    ios: {
      latestVersion: '2.3.0',
      buildNumber: 5,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadPageUrl: 'https://goltree.com/download#ios',
      testflightUrl: '',
      ciArtifactUrl: 'https://github.com/myfundeddesk/apextrade/actions/runs/50733300285',
      releaseNotes:
        'v2.3.0: Live UNUserNotificationCenter trade & account alerts (6s foreground native poller + deduplicated WKWebView JS bridge + APNs/FCM), on-demand Photos/Camera/Mic/Notification permissions, refined translucent frosted Capsule() glass balance, and animated 4-bar Goltree golden candlestick splash loader.',
    },
  });
});
