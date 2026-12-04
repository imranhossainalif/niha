// WhatsApp to the owner's own number. Two ways:
//  - CallMeBot (free, personal use): GET api.callmebot.com/whatsapp.php — the owner allows it once from his phone.
//  - Meta WhatsApp Cloud API: a text message works inside 24 h of his last message to the business number; outside that
//    window Meta only accepts an approved template, so we send WHATSAPP_TEMPLATE (a short "brief ready" note) instead.
import { cfg as cfgRaw, type ConfigKey } from '../config';
const cfg = async (k: ConfigKey) => (await cfgRaw(k)) ?? '';

const chunks = (text: string, max: number) => {
  const out: string[] = []; let cur = '';
  for (const line of text.split('\n')) {
    if ((cur + '\n' + line).length > max && cur) { out.push(cur); cur = line; } else cur = cur ? cur + '\n' + line : line;
  }
  if (cur) out.push(cur);
  return out;
};

export async function whatsappReady() {
  const provider = ((await cfg('WHATSAPP_PROVIDER')) || 'callmebot').trim().toLowerCase();
  const to = (await cfg('WHATSAPP_TO')).replace(/\D/g, '');
  if (!to) return { ok: false, provider, why: 'WHATSAPP_TO (tomar number) deya nai' };
  if (provider === 'cloud') {
    if (!(await cfg('WHATSAPP_TOKEN')) || !(await cfg('WHATSAPP_PHONE_ID'))) return { ok: false, provider, why: 'WhatsApp Cloud token ba phone ID nai' };
  } else if (!(await cfg('CALLMEBOT_APIKEY'))) return { ok: false, provider, why: 'CallMeBot API key nai' };
  return { ok: true, provider, why: '' };
}

export async function sendWhatsApp(text: string): Promise<{ provider: string; parts: number; note?: string }> {
  const ready = await whatsappReady();
  if (!ready.ok) throw Object.assign(new Error(ready.why + ' — Admin → Integrations → WhatsApp (Daily Brief)'), { status: 400, code: 'not_configured' });
  const to = (await cfg('WHATSAPP_TO')).replace(/\D/g, '');
  if (ready.provider === 'cloud') {
    const url = `https://graph.facebook.com/v21.0/${(await cfg('WHATSAPP_PHONE_ID')).trim()}/messages`;
    const headers = { authorization: 'Bearer ' + (await cfg('WHATSAPP_TOKEN')).trim(), 'content-type': 'application/json' };
    const parts = chunks(text, 3800);
    for (const body of parts) {
      const r = await fetch(url, { method: 'POST', headers, signal: AbortSignal.timeout(20000), body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body, preview_url: false } }) });
      const j = (await r.json().catch(() => ({}))) as { error?: { code?: number; message?: string } };
      if (r.ok) continue;
      const tpl = (await cfg('WHATSAPP_TEMPLATE')).trim();
      if (j.error?.code === 131047 && tpl) { // outside the 24 h window: only a template is allowed
        const t = await fetch(url, { method: 'POST', headers, signal: AbortSignal.timeout(20000), body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: tpl, language: { code: 'en' } } }) });
        if (!t.ok) throw new Error('WhatsApp template: ' + ((await t.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message);
        return { provider: 'cloud', parts: 1, note: '24 ghonta par — template pathano holo; reply dile porer brief puro text e jabe' };
      }
      throw new Error('WhatsApp Cloud: ' + (j.error?.message || 'HTTP ' + r.status));
    }
    return { provider: 'cloud', parts: parts.length };
  }
  const key = (await cfg('CALLMEBOT_APIKEY')).trim();
  const parts = chunks(text, 1200);
  for (const part of parts) {
    const r = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${to}&apikey=${encodeURIComponent(key)}&text=${encodeURIComponent(part)}`, { signal: AbortSignal.timeout(30000) });
    const body = await r.text();
    if (!r.ok || /error|invalid|not allowed|apikey/i.test(body) && !/queued|sent/i.test(body)) throw new Error('CallMeBot: ' + body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200));
    if (parts.length > 1) await new Promise((res) => setTimeout(res, 3000));
  }
  return { provider: 'callmebot', parts: parts.length };
}
