import { ensureFeedStarted, getAllQuotes, subscribeTicks } from '@/lib/market/feed';
import type { AccountType } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Real-time tick-by-tick SSE market stream.
 * Driven immediately by incoming Binance WebSocket & Swissquote BBO tick events
 * (coalesced gently to max ~10 updates/sec so browsers stay silky smooth at 60fps).
 */
export async function GET(req: Request) {
  await ensureFeedStarted();
  const url = new URL(req.url);
  const accountType = (url.searchParams.get('accountType') || 'STANDARD') as AccountType;
  const encoder = new TextEncoder();

  let closed = false;
  let unsubscribe: (() => void) | null = null;
  let heartbeat: NodeJS.Timeout | null = null;
  let flushTimer: NodeJS.Timeout | null = null;
  let lastSentAt = 0;

  const stream = new ReadableStream({
    start(controller) {
      const sendSnapshot = () => {
        if (closed) return;
        try {
          lastSentAt = Date.now();
          const payload = JSON.stringify({ quotes: getAllQuotes(accountType), ts: lastSentAt });
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        } catch {
          cleanup();
        }
      };

      const scheduleTickFlush = () => {
        if (closed || flushTimer) return;
        const elapsed = Date.now() - lastSentAt;
        const delay = elapsed >= 110 ? 0 : 110 - elapsed;
        flushTimer = setTimeout(() => {
          flushTimer = null;
          sendSnapshot();
        }, delay);
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
      };

      // Send initial full snapshot right away
      sendSnapshot();

      // Push live updates immediately on every incoming real tick
      unsubscribe = subscribeTicks(() => {
        scheduleTickFlush();
      });

      // Keep-alive heartbeat every 4s (also catches metadata/marketOpen changes)
      heartbeat = setInterval(() => {
        if (closed) return;
        if (Date.now() - lastSentAt >= 3500) {
          sendSnapshot();
        }
      }, 4000);

      req.signal?.addEventListener('abort', cleanup);
    },
    cancel() {
      closed = true;
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
