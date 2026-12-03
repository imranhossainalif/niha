import { z } from 'zod';
import { db } from '@/lib/db';
import { prisma } from '@/lib/prisma';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { newFlow, TEMPLATES } from '@/lib/agents/flow';

export const dynamic = 'force-dynamic';

/** Multi-agent tasks (latest first) + the templates you can start from. */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  const rows = await db(p).collection('agent_flows').orderBy('created_at', 'desc').limit(50).get();
  return json({ flows: rows.map((r) => ({ id: r.id, ...(r.data as object) })), templates: TEMPLATES });
});

const Body = z.object({ template: z.string(), business: z.string().min(1), goal: z.string().min(5).max(4000), title: z.string().max(140).optional(), run: z.boolean().default(true) });

/** Create a task from a template; run=true hands it to the worker at once. */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  const b = Body.parse(await req.json());
  const f = await newFlow(p, b);
  if (b.run) await prisma.job.create({ data: { kind: 'agent_flow', params: { id: f.id }, createdBy: p.kind === 'user' ? p.email : 'system' } });
  return json(f, 201);
});
