import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { automations, setWorkflowActive } from '@/lib/cc/automations';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'read'));
  return json(await automations());
});

/** Switch an n8n workflow on/off: {id, active}. */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const b = z.object({ id: z.string().min(1), active: z.boolean(), name: z.string().max(200).optional() }).parse(await req.json());
  await setWorkflowActive(b.id, b.active);
  await audit(p, b.active ? 'Turned on workflow' : 'Turned off workflow', b.name || b.id);
  return json({ ok: true });
});
