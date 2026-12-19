import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

const PUBLIC_KEYS = [
  'terminal.ordersEnabled',
  'terminal.ordersOffMessage',
  'terminal.buyEnabled',
  'terminal.sellEnabled',
  'terminal.pendingOrdersEnabled',
  'terminal.oneClickEnabled',
  'terminal.maxLotsPerOrder',
  'terminal.maxOpenPositionsPerAccount',
  'platform.depositsEnabled',
  'platform.withdrawalsEnabled',
  'platform.transfersEnabled',
  'platform.registrationsEnabled',
  'platform.maintenanceMode',
  'platform.maintenanceMessage',
] as const;

function parseSetting<T>(map: Map<string, string>, key: string, fallback: T): T {
  const raw = map.get(key);
  if (raw === undefined) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === undefined || parsed === null ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

export const GET = handle(async () => {
  const rows = await db.setting.findMany({
    where: { key: { in: [...PUBLIC_KEYS] } },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return ok({
    ordersEnabled: Boolean(parseSetting<boolean>(map, 'terminal.ordersEnabled', true)),
    ordersOffMessage: String(
      parseSetting<string>(
        map,
        'terminal.ordersOffMessage',
        'New order placement is temporarily paused by the brokerage desk.'
      )
    ),
    buyEnabled: Boolean(parseSetting<boolean>(map, 'terminal.buyEnabled', true)),
    sellEnabled: Boolean(parseSetting<boolean>(map, 'terminal.sellEnabled', true)),
    pendingOrdersEnabled: Boolean(parseSetting<boolean>(map, 'terminal.pendingOrdersEnabled', true)),
    oneClickEnabled: Boolean(parseSetting<boolean>(map, 'terminal.oneClickEnabled', true)),
    maxLotsPerOrder: Number(parseSetting<number>(map, 'terminal.maxLotsPerOrder', 100)),
    maxOpenPositionsPerAccount: Number(
      parseSetting<number>(map, 'terminal.maxOpenPositionsPerAccount', 200)
    ),
    depositsEnabled: Boolean(parseSetting<boolean>(map, 'platform.depositsEnabled', true)),
    withdrawalsEnabled: Boolean(parseSetting<boolean>(map, 'platform.withdrawalsEnabled', true)),
    transfersEnabled: Boolean(parseSetting<boolean>(map, 'platform.transfersEnabled', true)),
    registrationsEnabled: Boolean(parseSetting<boolean>(map, 'platform.registrationsEnabled', true)),
    maintenanceMode: Boolean(parseSetting<boolean>(map, 'platform.maintenanceMode', false)),
    maintenanceMessage: String(
      parseSetting<string>(
        map,
        'platform.maintenanceMessage',
        'Goltree is undergoing scheduled maintenance. Please check back shortly.'
      )
    ),
  });
});
