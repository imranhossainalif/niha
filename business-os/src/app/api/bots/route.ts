import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { listBots, rakazoSettings, BotServerError } from '@/lib/bots/rakazo';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Bots on the bot server + connection state. Never throws for a missing key: the page shows the setup steps. */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  const s = await rakazoSettings();
  const icons = Object.fromEntries((await db(p).collection('bot_profiles').limit(500).get()).map((r) => [r.id, String(r.data.icon || '')]));
  if (!s.key) return json({ connected: false, url: s.url, brain: s.brain, reason: 'not_configured', icons, bots: [] });
  try {
    return json({ connected: true, url: s.url, brain: s.brain, icons, bots: await listBots() });
  } catch (e) {
    const x = e as BotServerError;
    return json({ connected: false, url: s.url, brain: s.brain, reason: x.code || 'error', message: x.message, icons, bots: [] });
  }
});
