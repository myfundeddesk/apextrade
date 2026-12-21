import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  return ok({
    app: 'Goltree',
    bundleId: 'com.goltree.app',
    android: {
      latestVersion: '2.2.0',
      versionCode: 4,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadUrl: 'https://goltree.com/downloads/Goltree-v2.2.0.apk',
      fileSizeBytes: 1607915,
      sha256: '1F:04:24:7D:36:D1:E7:C1:0D:77:BF:16:A0:A7:99:67:9D:DA:8E:88:75:BD:03:32:7C:21:BD:15:C1:0B:40:39',
      fileSha256: '27383484292E87FF9317D1087D8F1B6DE08CC430518CF07D683B3C1D84858B40',
      releaseNotes:
        'v2.2.0: True transparent frosted-glass floating capsule pill (zero opaque tray behind the bar so page content scrolls visibly underneath) and single-bar full-screen Trading Terminal mode (native capsule auto-hides on tv.goltree.com & /webtrading so only the terminal capsule shows). Includes live Dark/Light theme sync, Gallery snapshots, biometrics, and GoltreeApp/2.2.0 independent sessions.',
    },
    ios: {
      latestVersion: '2.2.0',
      buildNumber: 4,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadPageUrl: 'https://goltree.com/download#ios',
      testflightUrl: '',
      ciArtifactUrl: 'https://github.com/myfundeddesk/apextrade/actions/runs/50733300285',
      releaseNotes:
        'v2.2.0: True transparent frosted-glass floating Capsule() pill overlaid directly on ZStack with zero opaque tray behind it, single-bar full-screen Trading Terminal mode (auto-hides on tv.goltree.com & /webtrading), live Dark/Light theme sync via gt_theme cookie, GoltreeApp/2.2.0 independent session marker, direct Photos chart snapshots, and full Camera/Mic/Photos/Face ID permissions.',
    },
  });
});
