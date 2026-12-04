import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';
import { BIZ_IDS } from '@/lib/business';
import { ceoView, ASSET_KINDS } from '@/lib/cc/ceo';
import { listKpis } from '@/lib/cc/kpi';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';
const Biz = z.string().refine((b) => BIZ_IDS.includes(b), 'unknown business');

export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  const v = await ceoView(p);
  const kpis = await listKpis(p, Object.fromEntries(v.rows.map((r) => [r.id, { revenue: r.revenue, profit: r.profit }])));
  return json({ ...v, kpis });
});

const Month = z.object({ kind: z.literal('month'), business: Biz, month: z.string().regex(/^\d{4}-\d\d$/), revenue: z.number().min(0).nullable().optional(), expense: z.number().min(0).nullable().optional(), hours_week: z.number().min(0).max(168).nullable().optional(), note: z.string().max(500).optional() });
const Asset = z.object({ kind: z.literal('asset'), id: z.string().optional(), business: Biz, name: z.string().min(1).max(120), asset_kind: z.enum(ASSET_KINDS.map((k) => k.id) as [string, ...string[]]), value: z.number().min(0), note: z.string().max(300).optional() });

/** {kind:'month', business, month, revenue?, expense?, hours_week?} — a field set to null goes back to the auto number. {kind:'asset', …} adds/edits an asset. */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const b = await req.json();
  const now = new Date().toISOString();
  if (b?.kind === 'asset') {
    const a = Asset.parse(b);
    const data = { business: a.business, name: a.name.trim(), kind: a.asset_kind, value: a.value, note: a.note ?? '', updated_at: now };
    const col = db(p).collection('assets');
    const id = a.id ? (await col.doc(a.id).set(data), a.id) : (await col.add(data)).id;
    await audit(p, a.id ? 'Edited asset' : 'Added asset', `${data.name} (${a.business})`, '৳' + a.value.toLocaleString('en-IN'));
    return json({ id });
  }
  const m = Month.parse(b);
  const ref = db(p).collection('ceo_month').doc(m.business + '_' + m.month);
  const cur = ((await ref.get())?.data ?? {}) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...cur, business: m.business, month: m.month, updated_at: now };
  for (const k of ['revenue', 'expense', 'hours_week', 'note'] as const) if (k in m) next[k] = m[k] ?? null;
  await ref.set(next);
  await audit(p, 'Updated CEO numbers', `${m.business} ${m.month}`, ['revenue', 'expense', 'hours_week'].filter((k) => k in m).map((k) => k + ' ' + (m[k as 'revenue'] ?? 'auto')).join(', '));
  return json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const id = new URL(req.url).searchParams.get('asset');
  if (!id) return json({ error: { code: 'bad_request', message: 'asset id missing' } }, 400);
  const cur = await db(p).collection('assets').doc(id).get();
  await db(p).collection('assets').doc(id).delete();
  await audit(p, 'Deleted asset', String((cur?.data as { name?: string } | undefined)?.name ?? id));
  return json({ ok: true });
});
