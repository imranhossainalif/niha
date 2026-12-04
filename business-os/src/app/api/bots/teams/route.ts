import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { ensureWorkspaceTeams, needOwner, type Team } from '@/lib/bots/store';
import { BIZ_IDS } from '@/lib/business';
import { db } from '@/lib/db';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  if (new URL(req.url).searchParams.get('ensure') === '1') await ensureWorkspaceTeams(p).catch(() => []);
  const rows = await db(p).collection('bot_teams').orderBy('created_at', 'asc').limit(200).get();
  return json({ teams: rows.map((r) => ({ id: r.id, ...(r.data as Team) })) });
});

const TeamIn = z.object({ id: z.string().optional(), name: z.string().min(1).max(80), members: z.array(z.string().min(1)).min(2).max(10), goal: z.string().max(500).optional(), business: z.string().refine((b) => BIZ_IDS.includes(b)).nullable().optional() });

export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const t = TeamIn.parse(await req.json());
  const col = db(p).collection('bot_teams');
  const prev = t.id ? ((await col.doc(t.id).get())?.data as Team | undefined) : undefined;
  const data: Team = { name: t.name.trim(), members: t.members, goal: t.goal?.trim() || '', business: t.business !== undefined ? t.business : prev?.business ?? null, created_at: prev?.created_at ?? new Date().toISOString() };
  const snap = t.id ? await col.doc(t.id).set(data) : await col.add(data);
  await audit(p, t.id ? 'Edited team' : 'Created team', data.name, data.members.length + ' members');
  return json({ id: snap.id, ...data }, 201);
});

export const DELETE = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return json({ error: { code: 'bad_request', message: 'id missing' } }, 400);
  const cur = await db(p).collection('bot_teams').doc(id).get();
  await db(p).collection('bot_teams').doc(id).delete();
  await audit(p, 'Deleted team', String((cur?.data as Team | undefined)?.name ?? id));
  return json({ ok: true });
});
