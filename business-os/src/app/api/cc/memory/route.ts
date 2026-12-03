import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';
import { BIZ_IDS } from '@/lib/business';
import { invalidateMemory, listMemory, type Memory } from '@/lib/cc/memory';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  return json({ memory: await listMemory(p) });
});

const Save = z.object({
  id: z.string().optional(), text: z.string().min(3).max(1000), kind: z.enum(['rule', 'fact', 'preference']).default('rule'),
  business: z.string().refine((b) => b === 'all' || BIZ_IDS.includes(b), 'unknown business').default('all'), on: z.boolean().default(true),
});

/** Add or edit one memory: {text, business, kind, on, id?}. */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const v = Save.parse(await req.json());
  const col = db(p).collection('agent_memory');
  const now = new Date().toISOString();
  const by = p.kind === 'user' ? p.email : 'system';
  const data = { text: v.text.trim(), business: v.business, kind: v.kind, on: v.on, updated_at: now };
  let id = v.id;
  if (id) { const cur = await col.doc(id).get(); await col.doc(id).set({ ...((cur?.data as Partial<Memory>) ?? { created_at: now, by }), ...data }); }
  else id = (await col.add({ ...data, by, created_at: now })).id;
  invalidateMemory();
  await audit(p, v.id ? 'Edited memory' : 'Added memory', data.text.slice(0, 120), v.business);
  return json({ id }, v.id ? 200 : 201);
});

export const DELETE = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return json({ error: { code: 'bad_request', message: 'id missing' } }, 400);
  const cur = await db(p).collection('agent_memory').doc(id).get();
  await db(p).collection('agent_memory').doc(id).delete();
  invalidateMemory();
  await audit(p, 'Deleted memory', String((cur?.data as Memory | undefined)?.text ?? id).slice(0, 120));
  return json({ ok: true });
});
