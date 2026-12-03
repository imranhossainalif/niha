import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { listTasks, needOwner, startTask } from '@/lib/bots/store';
import { sendTaskMessage } from '@/lib/bots/rakazo';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  return json({ tasks: await listTasks(p) });
});

const Start = z.object({ bot: z.string().optional(), team: z.string().optional(), text: z.string().min(1).max(20000), business: z.string().max(40).optional(), module: z.string().max(40).optional() })
  .refine((v) => !!v.bot !== !!v.team, 'Give either bot or team');
const Reply = z.object({ task: z.string().min(1), text: z.string().min(1).max(20000) });

/** Start a task ({bot|team, text}) or answer a waiting one ({task, text}). */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const body = await req.json();
  if (body && typeof body.task === 'string') {
    const r = Reply.parse(body);
    const t = await sendTaskMessage(r.task, r.text);
    const store = db(p).collection('bot_tasks');
    const old = await store.doc(r.task).get();
    if (old && t.id !== r.task) {
      const d = old.data as Record<string, unknown>;
      await store.doc(t.id).set({ ...d, rakazo_id: t.id, input: r.text, status: t.status, output: t.output || '', question: t.question ?? null, created_at: new Date().toISOString(), updated_at: t.updated_at });
    } else if (old) {
      await store.doc(r.task).update({ status: t.status, output: t.output || '', question: t.question ?? null, updated_at: t.updated_at });
    }
    return json({ ok: true, id: t.id, status: t.status });
  }
  return json(await startTask(p, Start.parse(body)), 201);
});
