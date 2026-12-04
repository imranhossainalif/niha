import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';
import { BIZ_IDS } from '@/lib/business';
import { listKpis, AUTO, type KpiDoc } from '@/lib/cc/kpi';
import { moneyThisMonth } from '@/lib/cc/ceo';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  const business = new URL(req.url).searchParams.get('business') || undefined;
  return json({ kpis: await listKpis(p, await moneyThisMonth(p), business), auto: AUTO });
});

const Save = z.object({
  id: z.string().optional(), business: z.string().refine((b) => BIZ_IDS.includes(b)), name: z.string().min(1).max(80),
  unit: z.enum(['৳', '#', '%', 'h']), period: z.enum(['day', 'week', 'month']), direction: z.enum(['up', 'down']).default('up'),
  target: z.number().min(0).nullable(), current: z.number().nullable().optional(), auto: z.string().nullable().optional(), note: z.string().max(300).optional(),
});

/** Add or edit a KPI. A typed-in `current` adds a point to its history (last 60). */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const v = Save.parse(await req.json());
  const col = db(p).collection('kpis');
  const now = new Date().toISOString();
  const auto = v.auto && v.auto in AUTO ? v.auto : null;
  if (v.id) {
    const cur = (await col.doc(v.id).get())?.data as unknown as KpiDoc | undefined;
    const history = [...(cur?.history ?? [])];
    if (v.current != null && v.current !== cur?.current) history.push({ d: now.slice(0, 10), v: v.current });
    await col.doc(v.id).set({ ...(cur ?? {}), business: v.business, name: v.name.trim(), unit: v.unit, period: v.period, direction: v.direction, target: v.target, current: v.current ?? cur?.current ?? null, auto, note: v.note ?? cur?.note ?? '', order: cur?.order ?? Date.now(), history: history.slice(-60), updated_at: now });
    await audit(p, 'Edited KPI', `${v.name} (${v.business})`, 'target ' + (v.target ?? '—') + (v.current != null ? ', current ' + v.current : ''));
    return json({ id: v.id });
  }
  const id = (await col.add({ business: v.business, name: v.name.trim(), unit: v.unit, period: v.period, direction: v.direction, target: v.target, current: v.current ?? null, auto, note: v.note ?? '', order: Date.now(), history: v.current != null ? [{ d: now.slice(0, 10), v: v.current }] : [], updated_at: now })).id;
  await audit(p, 'Added KPI', `${v.name} (${v.business})`);
  return json({ id }, 201);
});

export const DELETE = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return json({ error: { code: 'bad_request', message: 'id missing' } }, 400);
  const cur = await db(p).collection('kpis').doc(id).get();
  await db(p).collection('kpis').doc(id).delete();
  await audit(p, 'Deleted KPI', String((cur?.data as { name?: string } | undefined)?.name ?? id));
  return json({ ok: true });
});
