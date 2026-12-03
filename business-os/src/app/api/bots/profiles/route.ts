import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const In = z.object({ bot: z.string().min(1).max(200), icon: z.string().min(1).max(40) });

/** Save which icon (from the cute icon library) a bot uses in the Command Center. */
export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const { bot, icon } = In.parse(await req.json());
  await db(p).collection('bot_profiles').doc(bot).set({ icon, updated_at: new Date().toISOString() });
  return json({ ok: true });
});
