import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  return ok({
    app: 'Goltree',
    bundleId: 'com.goltree.app',
    android: {
      latestVersion: '2.1.0',
      versionCode: 3,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadUrl: 'https://goltree.com/downloads/Goltree-v2.1.0.apk',
      fileSizeBytes: 1607695,
      sha256: '1F:04:24:7D:36:D1:E7:C1:0D:77:BF:16:A0:A7:99:67:9D:DA:8E:88:75:BD:03:32:7C:21:BD:15:C1:0B:40:39',
      fileSha256: '567F012BE0B56A7E82754831ADFE40E9D4CAD17DFACDA70FCD2CC7E7255161DF',
      releaseNotes:
        'v2.1.0: Floating Capsule Pill bottom navigation, live Dark/Light theme sync across status bar, nav bar, and all *.goltree.com pages (restored Matte Obsidian & Brushed Champagne-Gold default), and deadlock-free GoltreeApp/2.1.0 native session handling that never signs out your desktop browser.',
    },
    ios: {
      latestVersion: '2.1.0',
      buildNumber: 3,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadPageUrl: 'https://goltree.com/download#ios',
      testflightUrl: '',
      ciArtifactUrl: 'https://github.com/myfundeddesk/apextrade/actions/runs/50733300285',
      releaseNotes:
        'v2.1.0: Floating Capsule Pill bottom tab bar with translucent glass & Champagne-Gold stroke, live Dark/Light theme sync via gt_theme cookie, GoltreeApp/2.1.0 independent native session marker, keyboard-aware pill auto-hide, direct Photos chart snapshot saving, and full Camera/Mic/Photos/Face ID permissions.',
    },
  });
});
