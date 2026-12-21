import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  return ok({
    app: 'Goltree',
    bundleId: 'com.goltree.app',
    android: {
      latestVersion: '2.0.0',
      versionCode: 2,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadUrl: 'https://goltree.com/downloads/Goltree-v2.0.0.apk',
      fileSizeBytes: 1600330,
      sha256: '1F:04:24:7D:36:D1:E7:C1:0D:77:BF:16:A0:A7:99:67:9D:DA:8E:88:75:BD:03:32:7C:21:BD:15:C1:0B:40:39',
      fileSha256: '61C22382F4D6C1E5C09B83BDEDE692D1DF58BD4CCF7E01713B8A2E938FBADF6C',
      releaseNotes:
        'v2.0.0: Hardware-accelerated TradingView charts, persistent session cookies, direct Gallery chart snapshot saving (Pictures/Goltree), full media/camera/audio/notification permissions, and native Obsidian-Gold bottom navigation.',
    },
    ios: {
      latestVersion: '2.0.0',
      buildNumber: 2,
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      downloadPageUrl: 'https://goltree.com/download#ios',
      testflightUrl: '',
      ciArtifactUrl: 'https://github.com/myfundeddesk/apextrade/actions/runs/50733300285',
      releaseNotes:
        'v2.0.0: Native Obsidian-Gold bottom tab bar, direct Photos chart snapshot saving with haptic feedback, full Camera/Mic/Photos/Face ID permissions, and improved TradingView terminal touch handling.',
    },
  });
});
