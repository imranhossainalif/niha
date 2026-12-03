import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { automations, n8n, n8nCall } from '@/lib/cc/automations';

export const dynamic = 'force-dynamic';

type Node = { id?: string; name: string; type: string; position?: [number, number]; disabled?: boolean; notes?: string };
type Conn = Record<string, Record<string, { node: string; type: string; index: number }[][]>>;

/** List of n8n workflows, or one workflow (?id=) with its nodes, links and last runs, for the read-only map. */
export const GET = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'read'));
  const id = new URL(req.url).searchParams.get('id');
  if (!id) { const a = await automations(); return json({ n8n: a.n8n, workflows: a.workflows }); }
  const { base } = await n8n();
  const [wf, ex] = await Promise.all([
    n8nCall('/api/v1/workflows/' + encodeURIComponent(id)) as Promise<{ id: string; name: string; active: boolean; nodes: Node[]; connections: Conn; updatedAt?: string; createdAt?: string }>,
    n8nCall('/api/v1/executions?limit=25&workflowId=' + encodeURIComponent(id)) as Promise<{ data: { id: string; status?: string; mode?: string; startedAt: string; stoppedAt?: string }[] }>,
  ]);
  const edges: { from: string; to: string }[] = [];
  for (const [from, outs] of Object.entries(wf.connections ?? {})) for (const lists of Object.values(outs)) for (const list of lists ?? []) for (const c of list ?? []) edges.push({ from, to: c.node });
  return json({
    id: wf.id, name: wf.name, active: wf.active, updatedAt: wf.updatedAt ?? null, url: `${base}/workflow/${wf.id}`,
    nodes: (wf.nodes ?? []).map((n) => ({ name: n.name, type: n.type, x: n.position?.[0] ?? 0, y: n.position?.[1] ?? 0, disabled: !!n.disabled })),
    edges,
    runs: (ex.data ?? []).map((e) => ({ id: e.id, status: e.status ?? 'unknown', mode: e.mode ?? '', at: e.startedAt, secs: e.stoppedAt ? Math.round((new Date(e.stoppedAt).getTime() - new Date(e.startedAt).getTime()) / 1000) : null })),
  });
});
