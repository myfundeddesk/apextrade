import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await requireAdmin();
  const row = await db.setting.findUnique({ where: { key: 'mobile.devices' } });
  let devices: Record<string, unknown>[] = [];
  if (row?.value) {
    try {
      const map = JSON.parse(row.value) as Record<string, Record<string, unknown>>;
      devices = Object.values(map).sort((a, b) =>
        String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
      );
    } catch {
      devices = [];
    }
  }
  const androidCount = devices.filter((d) => d.platform === 'android').length;
  const iosCount = devices.filter((d) => d.platform === 'ios').length;
  const pushReadyCount = devices.filter((d) => Boolean(d.fcmToken)).length;
  return ok({
    total: devices.length,
    androidCount,
    iosCount,
    pushReadyCount,
    devices: devices.map((d) => ({
      deviceId: d.deviceId,
      platform: d.platform,
      appVersion: d.appVersion,
      deviceModel: d.deviceModel,
      osVersion: d.osVersion,
      userId: d.userId,
      userEmail: d.userEmail,
      hasPushToken: Boolean(d.fcmToken),
      updatedAt: d.updatedAt,
    })),
  });
});
