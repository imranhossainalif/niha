import { z } from 'zod';
import { handle } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { chatStream } from '@/lib/bots/rakazo';
import { needOwner } from '@/lib/bots/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 900;

const In = z.object({ bot: z.string().min(1), text: z.string().min(1).max(20000) });

/** Streams one bot turn straight through (OpenAI-style SSE). The key stays on the server. */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const { bot, text } = In.parse(await req.json());
  const r = await chatStream(bot, text);
  return new Response(r.body, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', 'x-bot-task-id': r.headers.get('x-rakazo-task-id') || '' } });
});
