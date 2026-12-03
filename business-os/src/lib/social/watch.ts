// Social media watchdog. Runs every 15 minutes (worker) so problems show up BEFORE a post is due, not after:
//  - every connected account: can we still get a working token? (Facebook/Instagram page token, OAuth refresh)
//  - pre-flight: posts due in the next 3 hours — is every target account healthy, is every media file still there?
//  - overdue: scheduled posts whose time passed > 10 min ago but are still 'scheduled' (publish loop not running)
//  - failures: posts that ended failed/partial since the last run
// Each problem becomes one alert in `social_alerts` (deduped by key, re-sent at most every 12 h while it lasts,
// closed when it is fixed) and is POSTed to SOCIAL_ALERT_WEBHOOK (an n8n webhook that forwards to phone/Telegram/email).
// Nothing here publishes or changes a post: one publisher only (the worker), so n8n/agents can never double-post.
import { db, type Data } from '../db';
import { cfg } from '../config';
import { bizName } from '../business';
import type { SocialAccount, SocialPost } from '../jobs/social';
import { graph, metaTokens, pageToken } from './meta';
import { getAccess, tokenInfo, type Provider } from './oauth';
import { mediaFile } from './media';

export type Health = { status: 'ok' | 'warn' | 'broken'; error?: string; checked_at: string; expires_at?: number | null };
export type Alert = {
  key: string; type: 'account' | 'preflight' | 'overdue' | 'failed' | 'loop'; severity: 'warn' | 'bad';
  business: string; title: string; message: string; fix_url: string; entity?: string;
  open: boolean; first_at: string; last_sent_at?: string | null; closed_at?: string | null; sends?: number;
};

const ORIGIN = () => (process.env.PUBLIC_URL || 'https://os.easyfounder.si').replace(/\/$/, '');
const HEARTBEAT = 'social_loop';
const RESEND_H = 12;

/** The minute loop calls this; writes at most every 5 minutes. */
let lastBeat = 0;
export async function heartbeat() {
  if (Date.now() - lastBeat < 5 * 60e3) return;
  lastBeat = Date.now();
  await db().collection('system_health').doc(HEARTBEAT).set({ at: new Date().toISOString() }).catch(() => null);
}
export async function loopAt(): Promise<string | null> {
  return ((await db().collection('system_health').doc(HEARTBEAT).get())?.data as { at?: string } | undefined)?.at ?? null;
}

const short = (e: unknown) => String((e as Error)?.message || e).replace(/\s+/g, ' ').slice(0, 240);

/** One account: get a working token and make the cheapest read call. */
export async function checkAccount(a: SocialAccount & { id: string }, metaUsers: string[] | null): Promise<Health> {
  const now = new Date().toISOString();
  try {
    if (a.network === 'facebook' || a.network === 'instagram') {
      if (!metaUsers?.length) return { status: 'broken', error: 'Meta token nai — Admin → Integrations e System User token (META_SOCIAL_TOKEN) bosan', checked_at: now };
      const pageId = a.network === 'facebook' ? a.ext_id : a.page_id;
      if (!pageId) return { status: 'broken', error: 'Instagram er sathe Facebook Page link nai', checked_at: now };
      const token = await pageToken(pageId, metaUsers);
      await graph('/' + a.ext_id, { token, params: { fields: 'id' } });
      return { status: 'ok', checked_at: now };
    }
    const info = await tokenInfo(a.id);
    await getAccess(a.network as Provider, a.id); // refreshes early (10 min before expiry) under a lock
    const after = await tokenInfo(a.id);
    const exp = after?.expires_at ?? info?.expires_at ?? null;
    if (after && !after.refreshable && exp && exp - Date.now() < 10 * 864e5) {
      const days = Math.max(0, Math.floor((exp - Date.now()) / 864e5));
      return { status: 'warn', error: `Login ${days} din por shesh hobe — Accounts e "Reconnect" chapun (ei platform nijer theke refresh dey na)`, checked_at: now, expires_at: exp };
    }
    return { status: 'ok', checked_at: now, expires_at: exp };
  } catch (e) {
    return { status: 'broken', error: short(e), checked_at: now };
  }
}

async function sendWebhook(a: Alert, event: 'open' | 'reminder' | 'closed') {
  const url = await cfg('SOCIAL_ALERT_WEBHOOK');
  if (!url) return false;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ source: 'easyfounder', event, type: a.type, severity: a.severity, business: a.business, business_name: bizName(a.business), title: a.title, message: a.message, fix_url: a.fix_url, at: new Date().toISOString() }) });
    return r.ok;
  } catch { return false; }
}

/** Open or refresh an alert; send it when new, or again after RESEND_H while still open. */
async function raise(seen: Set<string>, a: Omit<Alert, 'open' | 'first_at'>) {
  seen.add(a.key);
  const ref = db().collection('social_alerts').doc(a.key);
  const cur = (await ref.get())?.data as Alert | undefined;
  const now = new Date().toISOString();
  const isNew = !cur || !cur.open;
  const due = isNew || !cur?.last_sent_at || Date.now() - Date.parse(cur.last_sent_at) > RESEND_H * 3600e3;
  const next: Alert = { ...a, open: true, first_at: isNew ? now : cur!.first_at, last_sent_at: cur?.last_sent_at ?? null, closed_at: null, sends: cur?.sends ?? 0 };
  if (due && (await sendWebhook(next, isNew ? 'open' : 'reminder'))) { next.last_sent_at = now; next.sends = (next.sends ?? 0) + 1; }
  else if (due && !next.last_sent_at) next.last_sent_at = null;
  if (isNew || due || cur?.message !== a.message) await ref.set(next as unknown as Data);
}

/** Close open alerts of the given types that were not raised in this run (the problem went away). */
async function closeRest(seen: Set<string>, types: Alert['type'][]) {
  for (const s of await db().collection('social_alerts').where('open', '==', true).limit(500).get()) {
    const a = s.data as Alert;
    if (seen.has(s.id) || !types.includes(a.type)) continue;
    const closed = { ...a, open: false, closed_at: new Date().toISOString() };
    await db().collection('social_alerts').doc(s.id).set(closed as unknown as Data);
    if (a.last_sent_at) await sendWebhook(closed, 'closed');
  }
}

export async function socialWatch() {
  const seen = new Set<string>();
  const now = Date.now();
  const accSnaps = await db().collection('social_accounts').limit(300).get();
  const accounts = accSnaps.map((s) => ({ id: s.id, ...(s.data as SocialAccount) })).filter((a) => a.active !== false);
  let metaUsers: string[] | null = null;
  if (accounts.some((a) => a.network === 'facebook' || a.network === 'instagram')) metaUsers = await metaTokens().catch(() => []);

  // 1) accounts
  const health: Record<string, Health> = {};
  for (const a of accounts) {
    const h = await checkAccount(a, metaUsers);
    health[a.id] = h;
    const prev = (a as { health?: Health }).health;
    // write only on change, or every 6 h, so the doc (and browsers syncing it) is not touched every 15 min
    if (!prev || prev.status !== h.status || prev.error !== h.error || now - Date.parse(prev.checked_at) > 6 * 3600e3) {
      await db().collection('social_accounts').doc(a.id).update({ health: h, error: h.status === 'ok' ? '' : h.error || '' }).catch(() => null);
    }
    if (h.status !== 'ok') {
      await raise(seen, { key: 'account_' + a.id, type: 'account', severity: h.status === 'broken' ? 'bad' : 'warn', business: a.business, entity: a.id,
        title: `${a.name} (${a.network}) ${h.status === 'broken' ? 'disconnect hoye geche' : 'shiggiri disconnect hobe'}`, message: h.error || '', fix_url: `${ORIGIN()}/social/${a.business}` });
    }
  }

  // 2) posts: pre-flight (next 3 h), overdue, recent failures
  const posts = (await db().collection('social_posts').where('status', 'in', ['scheduled', 'failed', 'partial']).limit(1000).get()).map((s) => ({ id: s.id, updatedAt: s.updatedAt, ...(s.data as SocialPost) }));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  let overdue = 0;
  for (const p of posts) {
    const at = Date.parse(p.scheduled_at || '');
    const when = p.scheduled_at ? new Date(at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const label = (p.text || '').replace(/\s+/g, ' ').slice(0, 60) || 'Post';
    const fix = `${ORIGIN()}/social/${p.business}`;
    if (p.status === 'scheduled' && at) {
      if (now - at > 10 * 60e3) {
        overdue++;
        await raise(seen, { key: 'overdue_' + p.id, type: 'overdue', severity: 'bad', business: p.business, entity: p.id, title: `Post er time par hoye geche kintu jay nai (${when})`, message: `"${label}" — publish loop cholche na. Worker container check korun.`, fix_url: fix });
      } else if (at - now < 3 * 3600e3) {
        const problems: string[] = [];
        for (const t of p.targets) {
          if (t.status === 'published') continue;
          const a = byId.get(t.account_id);
          if (!a) problems.push(`${t.name || t.network}: account ar connect nai`);
          else if (health[a.id]?.status === 'broken') problems.push(`${a.name}: ${health[a.id].error}`);
        }
        for (const m of p.media) if (!(await mediaFile(m.id))) problems.push(`Media file pawa jacche na (${m.id})`);
        if (problems.length) await raise(seen, { key: 'preflight_' + p.id, type: 'preflight', severity: 'bad', business: p.business, entity: p.id, title: `${when} er post jabe na — age thik korun`, message: `"${label}": ${problems.join(' · ')}`, fix_url: fix });
      }
    }
    if ((p.status === 'failed' || p.status === 'partial') && at && now - at < 48 * 3600e3) {
      const bad = p.targets.filter((t) => t.status === 'failed');
      await raise(seen, { key: 'failed_' + p.id, type: 'failed', severity: p.status === 'failed' ? 'bad' : 'warn', business: p.business, entity: p.id,
        title: `${p.status === 'failed' ? 'Post hoy nai' : 'Kichu platform e post hoy nai'} (${when})`, message: `"${label}" — ${bad.map((t) => `${t.name || t.network}: ${t.error || 'error'}`).join(' · ')}`, fix_url: fix });
    }
  }

  // 3) the publish loop itself (worker heartbeat)
  const beat = await loopAt();
  if (posts.some((p) => p.status === 'scheduled') && (!beat || now - Date.parse(beat) > 15 * 60e3)) {
    await raise(seen, { key: 'loop', type: 'loop', severity: 'bad', business: 'kidscare', title: 'Post publish system bondho', message: `Worker ${beat ? 'sesh cholche ' + new Date(beat).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }) : 'kokhono choleni'} — scheduled post jabe na.`, fix_url: ORIGIN() + '/automations' });
  }

  await closeRest(seen, ['account', 'preflight', 'overdue', 'failed', 'loop']);
  return { accounts: accounts.length, broken: Object.values(health).filter((h) => h.status === 'broken').length, warn: Object.values(health).filter((h) => h.status === 'warn').length, overdue, alerts_open: seen.size, webhook: !!(await cfg('SOCIAL_ALERT_WEBHOOK')) };
}

/** For the UI, n8n and agents: is social publishing healthy right now? */
export async function socialStatus(business?: string) {
  const beat = await loopAt();
  const alerts = (await db().collection('social_alerts').where('open', '==', true).limit(300).get()).map((s) => s.data as Alert).filter((a) => !business || a.business === business);
  const accounts = (await db().collection('social_accounts').limit(300).get()).map((s) => ({ id: s.id, ...(s.data as SocialAccount & { health?: Health }) }))
    .filter((a) => !business || a.business === business).map((a) => ({ id: a.id, business: a.business, network: a.network, name: a.name, status: a.health?.status ?? 'unknown', error: a.health?.error ?? (a.error || null), checked_at: a.health?.checked_at ?? null }));
  const loopOk = !!beat && Date.now() - Date.parse(beat) < 10 * 60e3;
  return { ok: loopOk && !alerts.some((a) => a.severity === 'bad'), loop_at: beat, loop_ok: loopOk, accounts, alerts };
}
