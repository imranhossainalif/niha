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

/** One streamed reply from a model (OpenAI-style SSE). The key stays on the server. */
export const POST = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'write'));
  const b = In.parse(await req.json());
  const stream = await chatStream(b.provider, b.model, b.messages, req.signal);
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
});
