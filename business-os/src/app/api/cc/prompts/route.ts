import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';
import { listPrompts, type Prompt } from '@/lib/cc/prompts';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  return json({ prompts: await listPrompts(p) });
});

const Save = z.object({ id: z.string().optional(), title: z.string().min(1).max(160), category: z.string().min(1).max(60), body: z.string().min(1).max(40000), tags: z.array(z.string().max(40)).max(20).optional() });

/** Create/edit ({title, category, body, id?}) or count a copy ({id, used: true}). */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const b = await req.json();
  const col = db(p).collection('prompts');
  if (b && b.used && typeof b.id === 'string') {
    const cur = await col.doc(b.id).get();
    if (cur) await col.doc(b.id).update({ uses: (Number((cur.data as Prompt).uses) || 0) + 1 });
    return json({ ok: true });
  }
  const v = Save.parse(b);
  const now = new Date().toISOString();
  const data = { title: v.title.trim(), category: v.category.trim(), body: v.body, tags: v.tags ?? [], updated_at: now };
  if (v.id) { const cur = await col.doc(v.id).get(); await col.doc(v.id).set({ ...(cur?.data ?? { uses: 0, created_at: now }), ...data }); return json({ id: v.id }); }
  const snap = await col.add({ ...data, uses: 0, created_at: now });
  return json({ id: snap.id }, 201);
});

export const DELETE = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return json({ error: { code: 'bad_request', message: 'id missing' } }, 400);
  await db(p).collection('prompts').doc(id).delete();
  return json({ ok: true });
});
