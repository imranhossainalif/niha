// Workspace for every business other than Kids Care (which has its own, deeper kidscare.ts). Same shape and UI:
// every old tab becomes a module card grouped by department, with counts and freshness from that business's own
// records, plus the scorecard, CEO numbers and the decisions waiting for the owner. Nothing here writes data.
import { db } from '../../db';
import type { Principal } from '../../access';
import { BIZ } from '../../business';
import { bdToday, daysTo, addDays } from '../../time';
import { tabsForBiz } from '../../../components/cc/LegacyFrame';
import { listKpis, type KpiRow } from '../kpi';
import { ceoView } from '../ceo';
import { allProspects, loadSettings } from '../../outreach/server';
import { queues, stats as orStats } from '../../outreach/core';
import type { Dept, Decision, Module, Tone, Kpi, Row } from './kidscare';

type R = Record<string, any>;
const num = (n: number) => Math.round(n || 0).toLocaleString('en-IN');
const tk = (n: number | null | undefined) => (n == null ? '—' : '৳' + Math.round(n).toLocaleString('en-IN'));
const short = (d: string) => new Date(d.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// tab → module: which department, icon, Banglish subtitle and which collections hold its records
const MOD: Record<string, { dept: string; icon: string; name?: string; sub: string; cols: string[] }> = {
  briefing: { dept: 'plan', icon: 'LayoutGrid', name: 'Overview', sub: 'Ei business er sob ek najore', cols: ['tasks', 'goals'] },
  goals: { dept: 'plan', icon: 'Target', name: 'Target & Goal', sub: 'Lokkho ar kotodur holo', cols: ['goals'] },
  funnel: { dept: 'plan', icon: 'Filter', name: 'Funnel', sub: 'Customer kivabe ashe, kine', cols: ['funnel_steps'] },
  engine: { dept: 'plan', icon: 'TrendingUp', name: 'Growth Engine', sub: 'Growth er plan ar formula', cols: ['playbooks'] },
  outreach: { dept: 'sales', icon: 'Users', name: 'Outreach', sub: 'Kar kache gelam, ke reply dilo, porer kaj', cols: ['outreach_prospects', 'outreach_activities', 'outreach_daily'] },
  pipeline: { dept: 'sales', icon: 'Filter', name: 'Pipeline', sub: 'Lead theke client', cols: ['leads', 'lead_lists'] },
  proposals: { dept: 'sales', icon: 'PenLine', name: 'Proposal', sub: 'Pathano proposal ar uttor', cols: ['proposals'] },
  clients: { dept: 'sales', icon: 'Users', name: 'Clients', sub: 'Chalu client ar tader kaj', cols: ['clients'] },
  sales: { dept: 'sales', icon: 'ShoppingBag', name: 'Sales', sub: 'Bikri ar lead', cols: ['leads', 'sales_daily'] },
  salesteam: { dept: 'sales', icon: 'PhoneCall', name: 'Sales Team', sub: 'Team er call ar order', cols: ['sales_team'] },
  inbox: { dept: 'sales', icon: 'MessageCircle', name: 'InboxPilot', sub: 'Messenger inbox', cols: ['inbox_config'] },
  marketing: { dept: 'marketing', icon: 'Megaphone', sub: 'Ad ar campaign', cols: ['daily_spend', 'spend_import'] },
  social: { dept: 'marketing', icon: 'Share2', name: 'Social Media', sub: 'Page, post, schedule', cols: ['social_accounts', 'social_posts'] },
  content: { dept: 'marketing', icon: 'PenLine', sub: 'Content idea ar plan', cols: ['posts', 'ideas'] },
  competitors: { dept: 'marketing', icon: 'Binoculars', name: 'Competitor', sub: 'Ki korche onnora', cols: ['comp_watch', 'comp_weekly'] },
  finance: { dept: 'money', icon: 'Wallet', sub: 'Ay, khoroch, fixed cost', cols: ['transactions', 'fixed_costs'] },
  afinance: { dept: 'money', icon: 'Receipt', name: 'Payment', sub: 'Client er payment', cols: ['client_payments'] },
  pl: { dept: 'money', icon: 'Scale', name: 'P&L', sub: 'Lav-khoti', cols: ['fixed_costs'] },
  costing: { dept: 'money', icon: 'Calculator', name: 'Product costing', sub: 'Product er khoroch', cols: ['pc_items'] },
  spend: { dept: 'money', icon: 'Receipt', name: 'Daily spend', sub: 'Protidiner khoroch', cols: ['daily_spend'] },
  onboarding: { dept: 'delivery', icon: 'CalendarCheck', sub: 'Notun client er shuru', cols: ['ctasks'] },
  delivery: { dept: 'delivery', icon: 'ListChecks', name: 'Kaj (Tasks)', sub: 'Client er kaj', cols: ['ctasks'] },
  reports: { dept: 'delivery', icon: 'TrendingUp', name: 'Result & Report', sub: 'Client er result', cols: ['client_metrics'] },
  operations: { dept: 'delivery', icon: 'ListChecks', sub: 'Kaj, deadline', cols: ['tasks'] },
  product: { dept: 'delivery', icon: 'Package', sub: 'Product / package', cols: ['packages', 'pc_items'] },
  playbook: { dept: 'delivery', icon: 'PenLine', name: 'Offer & SOP', sub: 'Offer, niyom, SOP', cols: ['playbooks', 'sops'] },
  proof: { dept: 'delivery', icon: 'Target', name: 'Proof', sub: 'Review, case study', cols: ['proofs'] },
  feedback: { dept: 'delivery', icon: 'MessageCircle', sub: 'Client er feedback', cols: ['feedback'] },
  attendance: { dept: 'delivery', icon: 'CalendarCheck', sub: 'Hajira', cols: ['sales_team'] },
  team: { dept: 'delivery', icon: 'Users', sub: 'Team, beton', cols: ['team'] },
  calendar: { dept: 'delivery', icon: 'CalendarDays', sub: 'Samner date ar kaj', cols: ['tasks', 'upcoming'] },
  ai: { dept: 'tools', icon: 'Bot', name: 'AI assistant & bots', sub: 'Ei business er data diye proshno', cols: ['bot_tasks'] },
  asettings: { dept: 'tools', icon: 'Settings', name: 'Agency settings', sub: 'Package, dam, niyom', cols: ['settings'] },
  settings: { dept: 'tools', icon: 'Settings', name: 'Settings', sub: 'Ei business er settings', cols: ['settings'] },
};
const DEPTS: { id: string; name: string; blurb: string; color: string }[] = [
  { id: 'plan', name: 'Plan & goal', blurb: 'Lokkho, funnel, growth plan', color: '#3266d6' },
  { id: 'sales', name: 'Sales & clients', blurb: 'Outreach, lead, proposal, client', color: '#C9661C' },
  { id: 'marketing', name: 'Marketing & content', blurb: 'Social, content, ad, competitor', color: '#8b6ef0' },
  { id: 'money', name: 'Money', blurb: 'Ay, khoroch, payment, lav-khoti', color: '#22a55a' },
  { id: 'delivery', name: 'Kaj, delivery & team', blurb: 'Kaj, client delivery, team, calendar', color: '#d98a14' },
  { id: 'tools', name: 'AI & settings', blurb: 'Bot, AI assistant, settings', color: '#6b6f68' },
];
const ALL_COLS = [...new Set(Object.values(MOD).flatMap((m) => m.cols))];

export async function genericCenter(p: Principal, biz: string) {
  const b = BIZ.find((x) => x.id === biz)!;
  const today = bdToday();
  const store = db(p);
  const S: Record<string, R[]> = {};
  await Promise.all(ALL_COLS.map(async (c) => {
    const q = c === 'settings' || c === 'inbox_config' ? store.collection(c) : store.collection(c).where('business', '==', biz);
    S[c] = (await q.limit(5000).get().catch(() => [])).map((r) => ({ id: r.id, ...(r.data as R), _updated: r.updatedAt }));
  }));
  S.settings = (S.settings ?? []).filter((s) => String(s.id).includes(biz) || s.business === biz);
  S.inbox_config = (S.inbox_config ?? []).filter((s) => s.id === biz);
  const ceo = await ceoView(p).catch(() => null);
  const money = ceo?.rows.find((r) => r.id === biz) ?? null;
  const kpis: KpiRow[] = await listKpis(p, ceo ? Object.fromEntries(ceo.rows.map((r) => [r.id, { revenue: r.revenue, profit: r.profit }])) : {}, biz).catch(() => []);

  const newest = (rows: R[]) => rows.map((r) => String(r.updated_at || r._updated?.toISOString?.() || r.created_at || r.date || '')).filter(Boolean).sort().at(-1) ?? null;
  const tasks = S.tasks ?? [];
  const open = tasks.filter((t) => !t.done);
  const overdue = open.filter((t) => t.date && String(t.date) < today);
  const doneWeek = tasks.filter((t) => t.done && String(t.done_at || '').slice(0, 10) >= addDays(today, -6)).length;
  const bots = S.bot_tasks ?? [];

  // outreach (LRF): funnel + today's queue straight from the CRM logic
  let outreach: { prospects: number; contacted: number; replies: number; queue: number; waiting: number; meetings: number; won: number } | null = null;
  if (biz === 'lrf') {
    const [pros, set, actsSnap] = await Promise.all([allProspects(p).catch(() => []), loadSettings(p).catch(() => null), store.collection('outreach_activities').limit(20000).get().catch(() => [])]);
    if (set) {
      const acts = actsSnap.map((r) => r.data as any);
      const st = orStats(pros, acts, addDays(today, -29), today, set);
      const q = queues(pros, today, set);
      outreach = { prospects: pros.length, contacted: st.contacted, replies: st.repliedPeople, queue: q.replies.length + q.overdue.length + q.due.length + q.first_msg.length + q.followup.length, waiting: q.replies.length, meetings: acts.filter((a) => a.type === 'meeting' && a.day >= addDays(today, -29)).length, won: pros.filter((x) => x.sales_stage === 'won').length };
    }
  }

  const modules: Module[] = tabsForBiz(biz).map(([tab, label], i) => {
    const def = MOD[tab] ?? { dept: 'tools', icon: 'LayoutGrid', sub: label, cols: [] };
    const rows = def.cols.flatMap((c) => S[c] ?? []);
    const last = newest(rows);
    const age = last ? -daysTo(last.slice(0, 10), today) : null;
    let status: Tone = rows.length === 0 ? 'off' : age != null && age <= 7 ? 'live' : 'manual';
    let status_label = rows.length === 0 ? 'Ekhono data nai' : age != null && age <= 7 ? (age <= 0 ? 'Aj update' : `${age}d age update`) : last ? `Shesh ${short(last)}` : 'Data ache';
    let summary = rows.length ? `${num(rows.length)} ta record.` + (last ? ` Shesh bodol ${short(last)}.` : '') : 'Ekhono kichu lekha hoyni. Niche theke shuru koro.';
    const kpis2: Kpi[] = [{ l: 'Record', v: num(rows.length) }];
    let table: Module['table'];
    let href: string | undefined;
    if (tab === 'briefing') {
      summary = `${open.length} ta kaj khola, ${overdue.length} ta deadline par. Ei soptahe ${doneWeek} ta shesh.` + (money?.profit != null ? ` Ei mash e profit ${tk(money.profit)}.` : '');
      kpis2.splice(0, 1, { l: 'Open tasks', v: num(open.length) }, { l: 'Overdue', v: num(overdue.length), tone: overdue.length ? 'bad' : undefined }, { l: 'Done (7d)', v: num(doneWeek) });
      status = 'live'; status_label = 'Live';
    }
    if (tab === 'goals') {
      const g = S.goals ?? [];
      table = { title: 'Goals', head: ['Goal', 'Ekhon', 'Target', 'Due'], rows: g.map((x): Row => [x.title || x.metric || '—', x.current ?? '—', x.target ?? '—', x.due || '—']) };
      kpis2.splice(0, 1, { l: 'Goals', v: num(g.length) }, { l: 'KPI target e', v: `${kpis.filter((k) => k.status === 'good').length}/${kpis.filter((k) => k.target != null).length}` });
    }
    if (tab === 'operations' || tab === 'calendar') {
      const list = tab === 'calendar' ? open.filter((t) => t.date && String(t.date) >= today && String(t.date) <= addDays(today, 14)) : open;
      table = { title: tab === 'calendar' ? 'Samner 14 din' : 'Khola kaj', head: ['Date', 'Kaj', 'Priority'], rows: list.sort((a, c) => String(a.date || '9').localeCompare(String(c.date || '9'))).slice(0, 40).map((t): Row => [t.date || '—', t.title || '—', t.priority || '—']) };
      summary = tab === 'calendar' ? `Samner 14 din e ${list.length} ta kaj.` : `${open.length} ta kaj khola, ${overdue.length} ta deadline par.`;
      kpis2.splice(0, 1, { l: tab === 'calendar' ? 'Next 14 days' : 'Open', v: num(list.length) }, { l: 'Overdue', v: num(overdue.length), tone: overdue.length ? 'bad' : undefined });
      if (open.length) { status = overdue.length ? 'needs' : 'live'; status_label = overdue.length ? `${overdue.length} ta deadline par` : 'Cholche'; }
    }
    if (tab === 'outreach' && outreach) {
      href = '/workspace/lrf/outreach';
      summary = `${num(outreach.prospects)} prospect · 30 din e ${num(outreach.contacted)} jon er kache gechi, ${num(outreach.replies)} jon reply dise. Ajke ${num(outreach.queue)} ta kaj.`;
      kpis2.splice(0, 1, { l: 'Ajker kaj', v: num(outreach.queue), tone: outreach.waiting ? 'warn' : undefined }, { l: 'Reply (30d)', v: num(outreach.replies) }, { l: 'Meeting (30d)', v: num(outreach.meetings) }, { l: 'Client', v: num(outreach.won) });
      status = outreach.prospects ? (outreach.waiting ? 'needs' : 'live') : 'off';
      status_label = outreach.prospects ? (outreach.waiting ? `${outreach.waiting} reply er uttor baki` : 'Cholche') : 'Ekhono prospect nai';
    }
    if (tab === 'social') {
      const acc = S.social_accounts ?? [], posts = S.social_posts ?? [];
      href = `/social/${biz}`;
      summary = acc.length ? `${acc.length} ta account connect, ${posts.filter((x) => x.status === 'scheduled').length} ta post schedule kora.` : 'Kono social account connect nai.';
      kpis2.splice(0, 1, { l: 'Accounts', v: num(acc.length) }, { l: 'Scheduled', v: num(posts.filter((x) => x.status === 'scheduled').length) });
      if (!acc.length) { status = 'off'; status_label = 'Account connect baki'; }
    }
    if (tab === 'finance' || tab === 'pl') {
      if (money) {
        summary = `Ei mash e ay ${tk(money.revenue)}, khoroch ${tk(money.expense)}, profit ${tk(money.profit)}.`;
        kpis2.splice(0, 1, { l: 'Ay', v: tk(money.revenue) }, { l: 'Khoroch', v: tk(money.expense) }, { l: 'Profit', v: tk(money.profit), tone: money.profit != null ? (money.profit >= 0 ? 'good' : 'bad') : undefined });
        href = '/workspace/ceo';
      }
    }
    if (tab === 'ai') {
      const need = bots.filter((t) => t.status === 'needs_input').length;
      summary = `${bots.length} ta bot kaj ei business er jonno; ${need} ta tomar uttor chay.`;
      kpis2.splice(0, 1, { l: 'Bot tasks', v: num(bots.length) }, { l: 'Need you', v: num(need), tone: need ? 'warn' : undefined });
      status = bots.length ? 'live' : 'off'; status_label = bots.length ? 'Bot kaj korche' : 'Kono bot kaj nai';
      href = '/chat';
    }
    return {
      id: tab, n: i + 1, dept: def.dept, icon: def.icon, name: def.name ?? label, sub: def.sub, tab,
      status, status_label, summary, kpis: kpis2, updated: last, source: def.cols.join(' + ') || '—', href, table,
    };
  });

  const depts: Dept[] = DEPTS.map((d) => ({ ...d, modules: modules.filter((m) => m.dept === d.id) })).filter((d) => d.modules.length);

  const decisions: Decision[] = [];
  for (const t of bots.filter((x) => x.status === 'needs_input')) decisions.push({ id: 'bot:' + t.id, kind: 'bot', title: `${t.bot_name} uttor chay`, text: String(t.question || t.input || '').slice(0, 220), at: t.updated_at, task: t.id, module: t.module || 'ai' });
  for (const k of kpis.filter((x) => x.status === 'bad')) decisions.push({ id: 'kpi:' + k.id, kind: 'goal', title: `${k.name} pichone`, text: `Ekhon ${k.value ?? '—'}, ei shomoye lagto ${k.expected ?? k.target}.`, module: 'goals' });
  const noTarget = kpis.filter((k) => k.target == null);
  if (noTarget.length) decisions.push({ id: 'kpi:targets', kind: 'goal', title: `${noTarget.length} ta KPI te target nai`, text: noTarget.map((k) => k.name).join(' · '), action: { label: 'Target dao', href: `/workspace/${biz}#scorecard` } });
  if (overdue.length) decisions.push({ id: 'goal:overdue', kind: 'goal', title: `${overdue.length} ta kaj deadline par`, text: overdue.slice(0, 3).map((t) => t.title).join(' · '), module: 'operations' });
  if (outreach?.waiting) decisions.push({ id: 'or:replies', kind: 'bot', title: `${outreach.waiting} prospect reply diyeche, uttor baki`, text: 'Outreach → Today te giye uttor dao.', action: { label: 'Outreach kholo', href: '/workspace/lrf/outreach' } });

  const counts = { live: modules.filter((m) => m.status === 'live').length, manual: modules.filter((m) => m.status === 'manual').length, stale: modules.filter((m) => m.status === 'stale' || m.status === 'needs').length, off: modules.filter((m) => m.status === 'off' || m.status === 'error').length, needs: decisions.length };
  const good = kpis.filter((k) => k.status === 'good').length, withT = kpis.filter((k) => k.target != null).length;
  const brief = [
    money?.profit != null ? `Ei mash e profit ${tk(money.profit)} (ay ${tk(money.revenue)}).` : 'Ei masher ay-khoroch ekhono lekha hoyni (CEO view e bosao).',
    withT ? `Scorecard: ${withT} tar moddhe ${good} ta target e.` : 'KPI gulote ekhono target nai.',
    `${open.length} ta kaj khola${overdue.length ? `, ${overdue.length} ta deadline par` : ''}.`,
    outreach ? `Outreach: ajke ${outreach.queue} ta kaj.` : '',
  ].filter(Boolean).join(' ');

  return { business: { id: b.id, name: b.name, color: b.color }, today, brief, counts, total: modules.length, depts, decisions, health_at: null as string | null, kpis, money };
}
