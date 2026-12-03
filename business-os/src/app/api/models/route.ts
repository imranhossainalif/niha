import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { PROVIDERS, listModels } from '@/lib/ai/providers';

export const dynamic = 'force-dynamic';

/** Providers with their live model lists (only for keys set in Admin). */
export const GET = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'read'));
  const out = await Promise.all(PROVIDERS.map(async (p) => ({ id: p.id, name: p.name, color: p.color, ...(await listModels(p)) })));
  return json({ providers: out });
});
