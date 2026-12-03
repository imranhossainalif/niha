import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { logs, usage, notifications, team } from '@/lib/cc/insights';

export const dynamic = 'force-dynamic';

/** ?view=logs|usage|notifications|team */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  const v = new URL(req.url).searchParams.get('view');
  if (v === 'logs') return json(await logs(p));
  if (v === 'usage') return json(await usage(p));
  if (v === 'notifications') return json(await notifications(p));
  if (v === 'team') return json(await team());
  return json({ error: { code: 'bad_request', message: 'view?' } }, 400);
});
