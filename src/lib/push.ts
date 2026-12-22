import 'server-only';
import crypto from 'node:crypto';
import { db } from '@/lib/db';

interface StoredMobileDevice {
  deviceId: string;
  fcmToken: string;
  platform: 'android' | 'ios' | 'web';
  userId: string | null;
  userEmail: string | null;
  updatedAt: string;
}

interface ServiceAccountCreds {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

function readServiceAccount(): ServiceAccountCreds | null {
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ServiceAccountCreds>;
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          project_id: parsed.project_id,
          client_email: parsed.client_email,
          private_key: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    }
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
    if (projectId && clientEmail && privateKey) {
      return {
        project_id: projectId,
        client_email: clientEmail,
        private_key: privateKey.replace(/\\n/g, '\n'),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getFcmAccessToken(creds: ServiceAccountCreds): Promise<string | null> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }
  try {
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64Url(
      JSON.stringify({
        iss: creds.client_email,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      })
    );
    const unsigned = `${header}.${payload}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const signature = base64Url(signer.sign(creds.private_key));
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    cachedAccessToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 3500) * 1000,
    };
    return data.access_token;
  } catch {
    return null;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  link?: string;
}

/**
 * Best-effort FCM HTTP v1 push dispatcher for registered Android/iOS tokens.
 * Note: Mobile apps ALSO run a zero-key native live notification poller + WebView bridge,
 * so live alerts work 100% even before FIREBASE_SERVICE_ACCOUNT_JSON is configured.
 */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (!userIds.length) return 0;
  const creds = readServiceAccount();
  if (!creds) return 0;

  try {
    const row = await db.setting.findUnique({ where: { key: 'mobile.devices' } });
    if (!row?.value) return 0;
    const registry = JSON.parse(row.value) as Record<string, StoredMobileDevice>;
    const targetSet = new Set(userIds);
    const tokens = new Set<string>();
    for (const dev of Object.values(registry)) {
      if (dev?.fcmToken && dev.userId && targetSet.has(dev.userId)) {
        tokens.add(dev.fcmToken.trim());
      }
    }
    if (!tokens.size) return 0;

    const accessToken = await getFcmAccessToken(creds);
    if (!accessToken) return 0;

    const endpoint = `https://fcm.googleapis.com/v1/projects/${creds.project_id}/messages:send`;
    const url = payload.link
      ? payload.link.startsWith('http')
        ? payload.link
        : `https://dash.goltree.com${payload.link.startsWith('/') ? payload.link : `/${payload.link}`}`
      : 'https://dash.goltree.com/pa/trading/accounts';

    let delivered = 0;
    await Promise.allSettled(
      Array.from(tokens).slice(0, 100).map(async (token) => {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: payload.title,
                body: payload.body,
              },
              data: {
                title: payload.title,
                body: payload.body,
                url,
              },
              android: {
                priority: 'high',
                notification: {
                  channel_id: 'goltree_alerts',
                  sound: 'default',
                  default_vibrate_timings: true,
                },
              },
              apns: {
                headers: { 'apns-priority': '10' },
                payload: {
                  aps: {
                    alert: { title: payload.title, body: payload.body },
                    sound: 'default',
                    badge: 1,
                  },
                },
              },
            },
          }),
        });
        if (res.ok) delivered += 1;
      })
    );
    return delivered;
  } catch {
    return 0;
  }
}
