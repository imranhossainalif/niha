import { z } from 'zod';
import { handle } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { chatStream } from '@/lib/ai/providers';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const In = z.object({
  provider: z.string().min(1), model: z.string().min(1).max(200),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant', 'system']), content: z.string().max(200000) })).min(1).max(200),
});

// How long we wait for the provider to START answering. Reasoning models think first; a provider that has
// not even answered with headers in this long is stuck (an OpenRouter endpoint did exactly that), so we
// stop waiting and tell the user instead of leaving the chat spinning.
const CONNECT_MS = Number(process.env.MODEL_CONNECT_TIMEOUT_MS) || 45000;

/** One streamed reply from a model (OpenAI-style SSE). The key stays on the server. */
export const POST = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'write'));
  const b = In.parse(await req.json());
  const enc = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(ctl) {
      const send = (s: string) => { try { ctl.enqueue(enc.encode(s)); } catch { /* client gone */ } };
      // Heartbeat: the browser gets bytes every 5 s, so a slow model still shows "working", never a freeze.
      const beat = setInterval(() => send(': ping\n\n'), 5000);
      const ac = new AbortController();
      const onAbort = () => ac.abort();
      req.signal.addEventListener('abort', onAbort);
      let timer: NodeJS.Timeout | undefined;
      try {
        const up = await Promise.race([
          chatStream(b.provider, b.model, b.messages, ac.signal),
          new Promise<never>((_, rej) => { timer = setTimeout(() => { ac.abort(); rej(new Error(`${b.model} ${Math.round(CONNECT_MS / 1000)}s e shuru kortei pare ni — onno model try korun.`)); }, CONNECT_MS); }),
        ]);
        clearTimeout(timer);
        const reader = up.getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          send(new TextDecoder().decode(value));
        }
      } catch (e) {
        const msg = String((e as Error)?.message || e).slice(0, 300);
        send('data: ' + JSON.stringify({ error: { message: (e as Error)?.name === 'AbortError' ? 'Bondho kora hoyeche' : msg } }) + '\n\n');
      } finally {
        clearTimeout(timer);
        clearInterval(beat);
        req.signal.removeEventListener('abort', onAbort);
        try { ctl.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(body, {
    headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  });
});
