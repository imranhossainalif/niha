import { z } from 'zod';
import { db } from '@/lib/db';
import { prisma } from '@/lib/prisma';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { stepAction } from '@/lib/agents/flow';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };
const notFound = () => Object.assign(new Error('Task nai'), { status: 404, code: 'not_found' });

export const GET = handle(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const p = await needPrincipal(req, 'read');
  const s = await db(p).collection('agent_flows').doc(id).get();
  if (!s) throw notFound();
  return json({ id, ...(s.data as object) });
});

const Body = z.object({ action: z.enum(['run', 'approve', 'retry', 'skip', 'model']), step: z.string().optional(), provider: z.enum(['anthropic', 'openai', 'deepseek', 'gemini', 'xai', 'openrouter', 'meta']).optional(), model: z.string().max(200).optional() });

/** {action:'run'} or a step action {action:'approve'|'retry'|'skip'|'model', step, provider?, model?}; approve/retry also start the run. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const p = await needPrincipal(req, 'write');
  const b = Body.parse(await req.json());
  if (!(await db(p).collection('agent_flows').doc(id).get())) throw notFound();
  if (b.action !== 'run') {
    if (!b.step) throw Object.assign(new Error('step dao'), { status: 400, code: 'bad_request' });
    await stepAction(p, id, { action: b.action, step: b.step, provider: b.provider, model: b.model });
  }
  const title = String(((await db(p).collection('agent_flows').doc(id).get())?.data as { title?: string } | undefined)?.title ?? id);
  await audit(p, b.action === 'run' ? 'Ran team task' : b.action === 'approve' ? 'Approved step' : b.action === 'retry' ? 'Retried step' : b.action === 'skip' ? 'Skipped step' : 'Changed step model', title, b.step ? b.step + (b.model ? ' → ' + b.provider + '/' + b.model : '') : undefined);
  if (b.action === 'run' || b.action === 'approve' || b.action === 'retry') await prisma.job.create({ data: { kind: 'agent_flow', params: { id }, createdBy: p.kind === 'user' ? p.email : 'system' } });
  return json({ ok: true });
});

export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const p = await needPrincipal(req, 'write');
  if (!(await db(p).collection('agent_flows').doc(id).delete())) throw notFound();
  await audit(p, 'Deleted team task', id);
  return json({ deleted: true });
});
