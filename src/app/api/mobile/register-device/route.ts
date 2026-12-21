import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, ok, parseJson } from '@/lib/api';
import { getCurrentUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const RegisterDeviceSchema = z.object({
  deviceId: z.string().min(4).max(128),
  fcmToken: z.string().max(512).optional().default(''),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
  appVersion: z.string().max(40).optional().default('1.0.0'),
  deviceModel: z.string().max(120).optional().default('Unknown'),
  osVersion: z.string().max(60).optional().default(''),
});

interface StoredMobileDevice {
  deviceId: string;
  fcmToken: string;
  platform: 'android' | 'ios' | 'web';
  appVersion: string;
  deviceModel: string;
  osVersion: string;
  userId: string | null;
  userEmail: string | null;
  updatedAt: string;
}

const REGISTRY_KEY = 'mobile.devices';
const MAX_DEVICES = 500;

export const POST = handle(async (req: Request) => {
  const data = await parseJson(req, RegisterDeviceSchema);
  const user = await getCurrentUser();

  const existingRow = await db.setting.findUnique({ where: { key: REGISTRY_KEY } });
  let registry: Record<string, StoredMobileDevice> = {};
  if (existingRow?.value) {
    try {
      const parsed = JSON.parse(existingRow.value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        registry = parsed as Record<string, StoredMobileDevice>;
      }
    } catch {
      registry = {};
    }
  }

  const prev = registry[data.deviceId];
  registry[data.deviceId] = {
    deviceId: data.deviceId,
    fcmToken: data.fcmToken.trim() || prev?.fcmToken || '',
    platform: data.platform,
    appVersion: data.appVersion,
    deviceModel: data.deviceModel,
    osVersion: data.osVersion,
    userId: user?.id ?? prev?.userId ?? null,
    userEmail: user?.email ?? prev?.userEmail ?? null,
    updatedAt: new Date().toISOString(),
  };

  // Prune oldest entries if registry exceeds cap
  const entries = Object.entries(registry);
  if (entries.length > MAX_DEVICES) {
    entries.sort((a, b) => (b[1].updatedAt || '').localeCompare(a[1].updatedAt || ''));
    registry = Object.fromEntries(entries.slice(0, MAX_DEVICES));
  }

  await db.setting.upsert({
    where: { key: REGISTRY_KEY },
    create: { key: REGISTRY_KEY, value: JSON.stringify(registry) },
    update: { value: JSON.stringify(registry) },
  });

  return ok({
    ok: true,
    registered: true,
    linkedUser: Boolean(user),
    hasPushToken: Boolean(registry[data.deviceId].fcmToken),
  });
});
