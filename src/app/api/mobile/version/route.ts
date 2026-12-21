import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  return ok({
    app: 'Goltree',
    bundleId: 'com.goltree.app',
    android: {
      latestVersion: '1.0.0',
      versionCode: 1,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadUrl: 'https://goltree.com/downloads/Goltree-v1.0.0.apk',
      sha256: '1F:04:24:7D:36:D1:E7:C1:0D:77:BF:16:A0:A7:99:67:9D:DA:8E:88:75:BD:03:32:7C:21:BD:15:C1:0B:40:39',
      releaseNotes:
        'Initial Goltree Android release with Firebase push alerts, biometric lock, KYC camera upload, and live TradingView terminal.',
    },
    ios: {
      latestVersion: '1.0.0',
      buildNumber: 1,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadPageUrl: 'https://goltree.com/download#ios',
      testflightUrl: '',
      ciArtifactUrl: 'https://github.com/myfundeddesk/apextrade/actions/runs/50733300285',
      releaseNotes:
        'Initial Goltree iOS release with APNs/Firebase push alerts, Face ID lock, and live TradingView terminal.',
    },
  });
});
