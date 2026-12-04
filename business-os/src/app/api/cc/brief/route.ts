import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { briefSettings, buildBrief, saveBriefSettings, sendBrief } from '@/lib/cc/brief';
import { whatsappReady } from '@/lib/notify/whatsapp';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Preview of today's brief + settings + whether WhatsApp is set up. */
export const GET = handle(async (req: Request) => {
  needOwner(await needPrincipal(req, 'read'));
  const [text, settings, wa] = await Promise.all([buildBrief(), briefSettings(), whatsappReady()]);
  return json({ text, settings, whatsapp: wa });
});

const Body = z.union([
  z.object({ action: z.literal('send') }),
  z.object({ action: z.literal('settings'), on: z.boolean(), time: z.string().regex(/^\d\d:\d\d$/) }),
]);

export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const b = Body.parse(await req.json());
  if (b.action === 'send') {
    const r = await sendBrief(p.kind === 'user' ? p.email : 'system');
    await audit(p, 'Sent Daily Brief', 'WhatsApp', r.provider + ' · ' + r.parts + ' part');
    return json(r);
  }
  const cur = await briefSettings();
  // changing the time to later today lets today's brief go out again at the new time
  await saveBriefSettings({ on: b.on, time: b.time, ...(b.time !== cur.time ? { last_day: null } : {}) });
  await audit(p, b.on ? 'Turned on Daily Brief' : 'Turned off Daily Brief', 'WhatsApp ' + b.time);
  return json({ ok: true });
});
