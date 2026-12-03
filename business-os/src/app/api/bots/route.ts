import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { listBots, rakazoSettings, BotServerError } from '@/lib/bots/rakazo';
import { needOwner } from '@/lib/bots/store';

export const dynamic = 'force-dynamic';

/** Bots on the bot server + connection state. Never throws for a missing key: the page shows the setup steps. */
export const GET = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'read'));
  const s = await rakazoSettings();
  if (!s.key) return json({ connected: false, url: s.url, brain: s.brain, reason: 'not_configured', bots: [] });
  try {
    return json({ connected: true, url: s.url, brain: s.brain, bots: await listBots() });
  } catch (e) {
    const x = e as BotServerError;
    return json({ connected: false, url: s.url, brain: s.brain, reason: x.code || 'error', message: x.message, bots: [] });
  }
});
