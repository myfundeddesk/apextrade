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
      downloadUrl: '',
      releaseNotes: 'Initial Goltree Mobile release with Firebase push alerts, live Exness+ terminal, and cross-subdomain SSO.',
    },
    ios: {
      latestVersion: '1.0.0',
      buildNumber: 1,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      testflightUrl: '',
      releaseNotes: 'Initial Goltree iOS release with APNs/Firebase push alerts, Face ID lock, and live Exness+ terminal.',
    },
  });
});
