import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { allowedBusinesses } from '@/lib/access';
import { socialStatus } from '@/lib/social/watch';

export const dynamic = 'force-dynamic';

/**
 * Is social publishing healthy? {ok, loop_at, loop_ok, accounts[{status,error}], alerts[open]}.
 * Read with an API key by n8n (dead-man check every 15 min) or by an agent; ?business= narrows it.
 */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  const business = new URL(req.url).searchParams.get('business') || undefined;
  const allowed = allowedBusinesses(p);
  if (allowed && (!business || !allowed.includes(business))) throw Object.assign(new Error('business dao (?business=)'), { status: 403, code: 'permission_denied' });
  return json(await socialStatus(business));
});
