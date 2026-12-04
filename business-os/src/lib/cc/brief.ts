// Daily Brief: one short WhatsApp message every morning — money this month, loans due, Kids Care calls/orders, scorecard,
// overdue work, bots waiting for the owner, broken connections. Built only from our records (FACT); no AI call.
import { db } from '../db';
import { SYSTEM } from '../access';
import { prisma } from '../prisma';
import { bdToday, daysTo } from '../time';
import { bizName } from '../business';
import { latestHealth } from '../health';
import { ceoView } from './ceo';
import { listKpis } from './kpi';
import { sendWhatsApp } from '../notify/whatsapp';

type R = Record<string, any>;
export type BriefSettings = { on: boolean; time: string; last_day?: string | null; last_status?: string | null; last_error?: string | null; last_at?: string | null };
const DEFAULTS: BriefSettings = { on: false, time: '09:00' };
const tk = (n: number | null | undefined) => (n == null ? '—' : (n < 0 ? '-৳' : '৳') + Math.abs(Math.round(n)).toLocaleString('en-IN'));
const short = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export async function briefSettings(): Promise<BriefSettings> {
  const d = (await db(SYSTEM).collection('brief_settings').doc('main').get().catch(() => null))?.data as Partial<BriefSettings> | undefined;
  return { ...DEFAULTS, ...(d ?? {}) };
}
export async function saveBriefSettings(patch: Partial<BriefSettings>) {
  const cur = await briefSettings();
  await db(SYSTEM).collection('brief_settings').doc('main').set({ ...cur, ...patch });
}

export async function buildBrief(): Promise<string> {
  const p = SYSTEM;
  const today = bdToday();
  const store = db(p);
  const [ceo, calls, tasks, bots, flows, alerts, health] = await Promise.all([
    ceoView(p),
    store.collection('calls_daily').orderBy('date', 'desc').limit(2).get().catch(() => []),
    store.collection('tasks').where('done', '==', false).limit(5000).get().catch(() => []),
    store.collection('bot_tasks').where('status', '==', 'needs_input').limit(50).get().catch(() => []),
    store.collection('agent_flows').limit(300).get().then((r) => r.filter((f) => ((f.data as R).steps ?? []).some((x: R) => x.status === 'needs_approval'))).catch(() => []),
    store.collection('social_alerts').where('open', '==', true).limit(50).get().catch(() => []),
    latestHealth().catch(() => null),
  ]);
  const kpis = await listKpis(p, Object.fromEntries(ceo.rows.map((r) => [r.id, { revenue: r.revenue, profit: r.profit }]))).catch(() => []);
  const L: string[] = [];
  const dow = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  L.push(`*EasyFounder · Ajker brief*`, dow, '');

  // money
  const t = ceo.totals;
  L.push('*💰 Taka (ei mash)*');
  L.push(`Ay ${tk(t.revenue)} · Khoroch ${tk(t.expense)} · Profit ${tk(t.profit)}`);
  const ranked = ceo.rows.filter((r) => r.profit != null && r.profit !== 0).sort((a, b) => (b.profit ?? 0) - (a.profit ?? 0));
  if (ranked.length) L.push('Business: ' + ranked.slice(0, 4).map((r) => `${r.name} ${tk(r.profit)}`).join(' · '));
  if (t.cash) L.push(`Cash/bank: ${tk(t.cash)}`);
  const soon = ceo.loansDue.filter((l) => daysTo(l.next_due, today) <= 7);
  if (soon.length) L.push(`⚠️ 7 din e loan due: ` + soon.slice(0, 4).map((l) => `${l.lender} (${short(l.next_due)})`).join(', ') + (soon.length > 4 ? ` +${soon.length - 4}` : ''));
  L.push('');

  // Kids Care calls
  const c = calls.map((r) => r.data as R).find((x) => x.date);
  if (c) {
    const age = -daysTo(String(c.date), today);
    L.push('*🍼 Kids Care*');
    L.push(`${short(String(c.date))}: ${Number(c.calls) || 0} call → ${Number(c.orders) || 0} order${c.order_tk ? ' · ' + tk(Number(c.order_tk)) : ''}${age > 2 ? ` (data ${age} din purono)` : ''}`);
    L.push('');
  }

  // scorecard
  const withT = kpis.filter((k) => k.target != null);
  if (withT.length) {
    const bad = withT.filter((k) => k.status === 'bad'), warn = withT.filter((k) => k.status === 'warn'), good = withT.filter((k) => k.status === 'good');
    L.push('*🎯 Scorecard*');
    L.push(`🟢 ${good.length} · 🟡 ${warn.length} · 🔴 ${bad.length}`);
    for (const k of bad.slice(0, 5)) L.push(`🔴 ${bizName(k.business)}: ${k.name} ${k.value ?? '—'}/${k.expected ?? k.target}`);
    L.push('');
  } else if (kpis.length) { L.push('*🎯 Scorecard*', 'Kono KPI te target nai — CEO view e target dao.', ''); }

  // work
  const open = tasks.map((r) => r.data as R);
  const overdue = open.filter((x) => x.date && String(x.date) < today);
  const dueToday = open.filter((x) => String(x.date || '') === today);
  if (overdue.length || dueToday.length) {
    L.push('*✅ Kaj*');
    if (dueToday.length) L.push(`Aj: ` + dueToday.slice(0, 5).map((x) => `${x.title}${x.business ? ' (' + bizName(x.business) + ')' : ''}`).join('; '));
    if (overdue.length) L.push(`Deadline par: ${overdue.length} ta`);
    L.push('');
  }

  // bots, approvals, problems
  const asks = bots.map((r) => r.data as R);
  const needs: string[] = [];
  if (asks.length) needs.push(`${asks.length} bot tomar uttor chay (${[...new Set(asks.map((a) => a.bot_name))].slice(0, 3).join(', ')})`);
  if (flows.length) needs.push(`${flows.length} team task tomar OK er opekkhay`);
  const broken = (health?.items ?? []).filter((i) => i.status === 'bad');
  if (broken.length) needs.push(`Connection bondho: ${broken.slice(0, 4).map((i) => i.name.split(' (')[0]).join(', ')}`);
  if (alerts.length) needs.push(`${alerts.length} social alert`);
  const failed = await prisma.job.count({ where: { status: 'failed', createdAt: { gte: new Date(Date.now() - 864e5) }, NOT: { error: 'Worker restarted' } } }).catch(() => 0);
  if (failed) needs.push(`${failed} automation fail (24 ghonta)`);
  if (needs.length) { L.push('*🔔 Tomar dekha dorkar*', ...needs.map((n) => '• ' + n), ''); }

  L.push('Dashboard: https://os.easyfounder.si/workspace/ceo');
  return L.join('\n');
}

/** Build and send now. Records the result in brief_settings. */
export async function sendBrief(by = 'system') {
  const text = await buildBrief();
  try {
    const r = await sendWhatsApp(text);
    await saveBriefSettings({ last_day: bdToday(), last_status: 'sent' + (r.note ? ' · ' + r.note : ''), last_error: null, last_at: new Date().toISOString() });
    return { ok: true, ...r, by, chars: text.length };
  } catch (e) {
    await saveBriefSettings({ last_day: bdToday(), last_status: 'failed', last_error: String((e as Error).message).slice(0, 300), last_at: new Date().toISOString() });
    throw e;
  }
}

/** Worker minute loop: queue the brief once a day when its time has come (Dhaka time). */
let cache: { at: number; s: BriefSettings } | null = null;
export async function briefDue(): Promise<boolean> {
  if (!cache || Date.now() - cache.at > 60e3) cache = { at: Date.now(), s: await briefSettings() };
  const s = cache.s;
  if (!s.on) return false;
  const today = bdToday();
  if (s.last_day === today) return false;
  const now = new Date(Date.now() + 6 * 3600e3).toISOString().slice(11, 16);
  if (now < (s.time || '09:00')) return false;
  await saveBriefSettings({ last_day: today, last_status: 'queued' });
  cache = null;
  return true;
}
