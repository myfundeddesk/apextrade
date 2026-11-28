import { ensureFeedStarted, getAllQuotes } from '@/lib/market/feed';
import type { AccountType } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  await ensureFeedStarted();
  const url = new URL(req.url);
  const accountType = (url.searchParams.get('accountType') || 'STANDARD') as AccountType;
  const encoder = new TextEncoder();

  let timer: NodeJS.Timeout | null = null;
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        if (closed) return;
        try {
          const payload = JSON.stringify({ quotes: getAllQuotes(accountType), ts: Date.now() });
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        } catch {
          closed = true;
        }
      };
      send();
      timer = setInterval(send, 1000);
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
