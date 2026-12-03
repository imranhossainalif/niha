import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { overview } from '@/lib/cc/overview';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Everything the Overview page shows, from live sources. */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  return json(await overview(p));
});
