import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { serverStatus } from '@/lib/cc/server';

export const dynamic = 'force-dynamic';

/** Live CPU / RAM / disk of the VPS and a quick check of each service. */
export const GET = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'read'));
  return json(await serverStatus());
});
