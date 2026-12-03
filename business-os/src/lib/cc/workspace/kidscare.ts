// Kids Care BD workspace (Command Center): every old dashboard tab becomes a module, grouped by department.
// Each module reads its own records and reports FACT numbers + how fresh the data is. Nothing here writes data.
import { db } from '../../db';
import { prisma } from '../../prisma';
import type { Principal } from '../../access';
import { latestHealth } from '../../health';
import { bdToday, daysTo, addDays } from '../../time';
import { plMonth, plMonthList, spendItems, type State } from '../../calc/pl';
import { engNums, engUnit } from '../../calc/engine';

type R = Record<string, any>;
export type Tone = 'live' | 'stale' | 'needs' | 'off' | 'error' | 'manual';
export type Kpi = { l: string; v: string; s?: string; tone?: 'good' | 'bad' | 'warn' };
export type Row = (string | number)[];
export type Module = {
  id: string; n: number; dept: string; icon: string; name: string; sub: string;
  status: Tone; status_label: string; summary: string;
  kpis: Kpi[]; updated: string | null; source: string;
  tab: string; href?: string; job?: string; fix?: { label: string; href: string };
  chart?: { title: string; labels: string[]; values: number[]; unit?: string };
  table?: { title: string; head: string[]; rows: Row[] };
  notes?: { kind: 'FACT' | 'HYPOTHESIS'; text: string }[];
};
export type Dept = { id: string; name: string; blurb: string; color: string; modules: Module[] };
export type Decision = { id: string; kind: 'bot' | 'data' | 'goal'; title: string; text: string; module?: string; at?: string | null; action?: { label: string; href?: string; job?: string }; task?: string };

const tk = (n: number) => '৳' + Math.round(n || 0).toLocaleString('en-IN');
const num = (n: number) => Math.round(n || 0).toLocaleString('en-IN');
const pct = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) + '%' : '—');
const sum = (a: R[], f: (x: R) => unknown) => a.reduce((s, r) => s + (Number(f(r)) || 0), 0);
const short = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthName = (m: string) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** live ≤ 2 days old, else stale ("data stopped on …"). */
function freshness(date: string | null | undefined, today: string, maxDays = 2): { tone: Tone; label: string } {
  if (!date) return { tone: 'off', label: 'No data yet' };
  const age = -daysTo(date.slice(0, 10), today);
  if (age <= maxDays) return { tone: 'live', label: age <= 0 ? 'Live · today' : `Live · ${age}d ago` };
  return { tone: 'stale', label: `Stopped ${short(date.slice(0, 10))}` };
}

const COLS = ['sales_daily', 'calls_daily', 'pl_kidscare', 'spend_import', 'daily_spend', 'fixed_costs', 'transactions', 'settings', 'pc_items', 'product_costing',
  'kc_packing', 'sales_team', 'goals', 'tasks', 'funnel_steps', 'ideas', 'comp_watch', 'comp_weekly', 'social_accounts', 'social_posts', 'ib_products', 'inbox_products',
  'team', 'dues', 'playbooks', 'upcoming', 'bot_tasks', 'inbox_config', 'social_alerts'];
const KC_ONLY = new Set(['sales_daily', 'pl_kidscare', 'spend_import', 'kc_packing', 'sales_team', 'calls_daily', 'product_costing', 'inbox_config']);

async function loadState(p: Principal): Promise<State> {
  const store = db(p);
  const S: State = {};
  await Promise.all(COLS.map(async (c) => {
    const q = store.collection(c);
    const rows = await (KC_ONLY.has(c) || c === 'settings' || c === 'bot_tasks' ? q : q.where('business', '==', 'kidscare')).limit(5000).get().catch(() => []);
    S[c] = rows.map((r) => ({ id: r.id, ...(r.data as R), _updated: r.updatedAt }));
  }));
  return S;
}

export async function kidscareCenter(p: Principal) {
  const today = bdToday();
  const month = today.slice(0, 7);
  const S = await loadState(p);
  const health = await latestHealth();
  const hc = (id: string) => health?.items.find((i) => i.id === id);
  const hOk = (id: string) => hc(id)?.status === 'ok';
  const get = (c: string, id: string) => (S[c] ?? []).find((d) => d.id === id);
  const sprint = get('settings', 'sprint_kidscare') ?? {};
  const reps: string[] = sprint.reps ?? [];

  /* ---------- sales & orders ---------- */
  const sales = (S.sales_daily ?? []).filter((r) => r.business === 'kidscare').sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const lastSale = sales.at(-1)?.date ?? null;
  const fresSales = freshness(lastSale, today);
  const last30 = sales.filter((r) => lastSale && daysTo(r.date, lastSale) > -30);
  const thisMonthSales = sales.filter((r) => String(r.date).startsWith(month));

  const calls = (S.calls_daily ?? []).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const lastCall = calls.at(-1);
  const fresCalls = freshness(lastCall?.date, today);
  const live = get('sales_team', 'live_calls') ?? {};
  const todayRows: R[] = Array.isArray(live.today) ? live.today : [];
  const todayReps = todayRows.filter((r) => String(r.name).toLowerCase() !== 'total');
  const pipeline: R[] = Array.isArray(live.pipeline) ? live.pipeline : [];
  const callTarget = (Number(sprint.rep_calls_day) || 0) * (reps.length || todayReps.length);
  const callsMonth = calls.filter((r) => String(r.date).startsWith(month));
  const last14 = calls.slice(-14);

  const eng = engNums(S, 'kidscare', lastSale ?? today);
  const unit = engUnit(S, 'kidscare', today);
  const target = Number(sprint.sales_target) || 0;
  const monthRev = sum(thisMonthSales, (r) => r.delivered_amount);

  const overview: Module = {
    id: 'overview', n: 1, dept: 'sales', icon: 'LayoutGrid', name: 'Business overview', sub: 'Aajker chobi ek nojore', tab: 'briefing',
    status: fresCalls.tone === 'live' && fresSales.tone === 'live' ? 'live' : fresCalls.tone === 'live' ? 'stale' : fresCalls.tone, status_label: fresCalls.tone === 'live' && fresSales.tone !== 'live' ? 'Orders data purono' : fresCalls.label,
    summary: lastCall ? `${short(lastCall.date)}: ${num(lastCall.calls)} call, ${num(lastCall.received)} receive, ${num(lastCall.orders)} order (call team).` + (lastSale ? ` Nuport order data sesh ${short(lastSale)}.` : '') : 'Kono data nai.',
    kpis: [
      { l: 'Calls · ' + (lastCall ? short(lastCall.date) : '—'), v: num(lastCall?.calls), s: callTarget ? `target ${num(callTarget)}` : undefined, tone: callTarget && lastCall ? (lastCall.calls >= callTarget ? 'good' : 'warn') : undefined },
      { l: 'Call orders · ' + (lastCall ? short(lastCall.date) : '—'), v: num(lastCall?.orders), s: sprint.orders_day_team ? `target ${sprint.orders_day_team}/day` : undefined },
      { l: 'Delivered sales · 30d', v: tk(eng.c.rev), s: eng.p.rev ? `${eng.c.rev >= eng.p.rev ? '▲' : '▼'} ${pct(Math.abs(eng.c.rev - eng.p.rev) / eng.p.rev)} vs ager 30d` : undefined, tone: eng.c.rev >= eng.p.rev ? 'good' : 'bad' },
      { l: unit ? `Net profit · ${monthName(unit.m)}` : 'Net profit', v: unit ? tk(unit.net) : '—', tone: unit ? (unit.net >= 0 ? 'good' : 'bad') : undefined },
    ],
    updated: lastCall?.asof ?? null, source: 'calls_daily + sales_daily + P&L',
    chart: { title: 'Calls per day · last 14 days', labels: last14.map((r) => short(r.date)), values: last14.map((r) => Number(r.calls) || 0) },
    notes: [{ kind: 'FACT', text: `Delivered sales last 30 days (to ${lastSale ? short(lastSale) : '—'}): ${tk(eng.c.rev)} from ${num(eng.c.deliv)} delivered orders.` }],
  };

  const orders: Module = {
    id: 'orders', n: 2, dept: 'sales', icon: 'Package', name: 'Orders & delivery', sub: 'Nuport order, courier, return', tab: 'sales', job: 'nuport_sync',
    status: fresSales.tone, status_label: fresSales.tone === 'stale' && !hOk('nuport') ? 'Nuport connect baki' : fresSales.label,
    summary: lastSale ? `Last 30 days: ${num(sum(last30, (r) => r.orders))} order, ${num(sum(last30, (r) => r.cancelled))} cancel, ${num(sum(last30, (r) => r.delivered))} delivered, ${num(sum(last30, (r) => r.sent_returned))} return.` : 'Nuport theke order ase nai.',
    kpis: [
      { l: 'Orders · 30d', v: num(sum(last30, (r) => r.orders)) },
      { l: 'Delivered · 30d', v: num(sum(last30, (r) => r.delivered)), s: tk(sum(last30, (r) => r.delivered_amount)) },
      { l: 'In transit (latest)', v: num(sales.at(-1)?.sent_in_transit), s: tk(sales.at(-1)?.sent_in_transit_amount) },
      { l: 'Return rate · 30d', v: pct(sum(last30, (r) => r.sent_returned) / (sum(last30, (r) => r.sent) || 1)), tone: sum(last30, (r) => r.sent_returned) / (sum(last30, (r) => r.sent) || 1) > 0.15 ? 'bad' : undefined },
    ],
    updated: sales.at(-1)?.asof ?? null, source: 'Nuport → sales_daily',
    fix: hOk('nuport') ? undefined : { label: 'Nuport key bosao', href: '/admin#integrations' },
    chart: { title: 'Orders per day · last 30 days of data', labels: last30.map((r) => short(r.date)), values: last30.map((r) => Number(r.orders) || 0) },
    table: { title: 'Last 10 days', head: ['Date', 'Orders', 'Cancel', 'Sent', 'Delivered', 'Delivered ৳', 'Return', 'Cash due'], rows: sales.slice(-10).reverse().map((r) => [short(r.date), num(r.orders), num(r.cancelled), num(r.sent), num(r.delivered), tk(r.delivered_amount), num(r.sent_returned), tk(r.cash_due)]) },
    notes: fresSales.tone === 'live' ? [] : [{ kind: 'FACT', text: `Nuport order data ${lastSale ? short(lastSale) : 'shuru'} er por ar ase nai.` + (hOk('nuport') ? ' Nuport connect ache — "Run now" diye sync chalao.' : ' Notun server e NUPORT_API_KEY bosano hoy nai.') }],
  };

  const callsMod: Module = {
    id: 'calls', n: 3, dept: 'sales', icon: 'PhoneCall', name: 'Call team', sub: 'Rep er call, receive, order', tab: 'salesteam', job: 'sheets_sync',
    status: fresCalls.tone, status_label: fresCalls.label,
    summary: lastCall ? `${live.today_label || short(lastCall.date)}: ${num(lastCall.calls)} call · ${num(lastCall.received)} receive (${pct(lastCall.received / (lastCall.calls || 1))}) · ${num(lastCall.orders)} order.` : 'Call sheet theke data ase nai.',
    kpis: [
      { l: 'Calls · ' + (lastCall ? short(lastCall.date) : '—'), v: num(lastCall?.calls), s: callTarget ? `target ${num(callTarget)}` : undefined, tone: callTarget && lastCall ? (lastCall.calls >= callTarget ? 'good' : 'warn') : undefined },
      { l: 'Received', v: num(lastCall?.received), s: pct((lastCall?.received || 0) / (lastCall?.calls || 1)) },
      { l: 'Orders · ' + (lastCall ? short(lastCall.date) : '—'), v: num(lastCall?.orders), s: sprint.orders_day_team ? `target ${sprint.orders_day_team}` : undefined },
      { l: 'Calls this month', v: num(sum(callsMonth, (r) => r.calls)), s: `${num(sum(callsMonth, (r) => r.orders))} order` },
    ],
    updated: lastCall?.asof ?? null, source: 'Call sheet → calls_daily (every ~30 min)',
    chart: { title: 'Calls per day · last 14 days', labels: last14.map((r) => short(r.date)), values: last14.map((r) => Number(r.calls) || 0) },
    table: todayReps.length ? { title: 'By rep · ' + (live.today_label || ''), head: ['Rep', 'Calls', 'Target', 'Received', 'Orders', 'Conv.', 'Leads due today', 'Overdue'], rows: todayRows.map((r) => { const pl = pipeline.find((x) => x.name === r.name) ?? {}; return [r.name, num(r.calls), num(r.target), num(r.received), num(r.orders), (r.conv_pct ?? 0) + '%', num(pl.due_today), num(pl.overdue)]; }) } : undefined,
    notes: todayReps.filter((r) => r.target && r.calls < r.target).length ? [{ kind: 'FACT', text: `${todayReps.filter((r) => r.target && r.calls < r.target).map((r) => r.name).join(', ')} er call target er niche (${live.today_label || ''}).` }] : [],
  };

  const growth: Module = {
    id: 'growth', n: 4, dept: 'sales', icon: 'TrendingUp', name: 'Growth engine', sub: 'Lead × conversion × AOV × frequency', tab: 'engine',
    status: fresSales.tone === 'live' ? 'live' : 'stale', status_label: fresSales.tone === 'live' ? 'Live' : 'Orders data purono',
    summary: `30 din e ${num(eng.c.orders)} order, AOV ${tk(eng.aov)}` + (sprint.aov_target ? ` (target ${tk(sprint.aov_target)})` : '') + (unit ? `, break-even ROAS ${unit.be.toFixed(2)}.` : '.'),
    kpis: [
      { l: 'AOV · 30d', v: tk(eng.aov), s: sprint.aov_target ? `target ${tk(sprint.aov_target)}` : undefined, tone: sprint.aov_target ? (eng.aov >= sprint.aov_target ? 'good' : 'warn') : undefined },
      { l: 'Cancel rate', v: pct(eng.c.cancel / (eng.c.orders || 1)) },
      { l: unit ? `MER · ${monthName(unit.m)}` : 'MER', v: unit && unit.mer ? unit.mer.toFixed(2) : '—', s: unit ? `break-even ${unit.be.toFixed(2)}` : undefined, tone: unit && unit.mer ? (unit.mer >= unit.be ? 'good' : 'bad') : undefined },
      { l: 'Call → order · 30d', v: pct(eng.cl.ord / (eng.cl.rcv || 1)), s: `${num(eng.cl.ord)} / ${num(eng.cl.rcv)} received` },
    ],
    updated: sales.at(-1)?.asof ?? null, source: 'sales_daily + calls + P&L',
    notes: unit ? [{ kind: 'FACT', text: `${monthName(unit.m)}: gross margin ${pct(unit.gm)}, ad cost ${tk(unit.ads)}, sales ${tk(unit.sales)}.` }, { kind: 'HYPOTHESIS', text: 'MER break-even er niche thakle ad budget baranor age offer/AOV thik kora beshi kaje lagte pare.' }] : [],
  };

  const goalsAll = (S.goals ?? []).filter((g) => g.status !== 'done' && g.status !== 'archived');
  const goals: Module = {
    id: 'goals', n: 5, dept: 'sales', icon: 'Target', name: 'Targets & goals', sub: 'Mash er target o progress', tab: 'goals',
    status: target || goalsAll.length ? 'manual' : 'off', status_label: target || goalsAll.length ? `${goalsAll.length} goal active` : 'Target set kora nai',
    summary: target ? `${sprint.month ? monthName(sprint.month) : 'Ei mash'} sales target ${tk(target)}; team ${sprint.orders_day_team ?? '—'} order/din, rep ${sprint.rep_calls_day ?? '—'} call/din.` : 'Sales target set kora nai.',
    kpis: [
      { l: 'Sales target', v: target ? tk(target) : '—', s: sprint.month ? monthName(sprint.month) : undefined },
      { l: 'Delivered this month', v: tk(monthRev), s: target ? pct(monthRev / target) + ' of target' : undefined, tone: target ? (sprint.month === month ? 'warn' : undefined) : undefined },
      { l: 'Orders/day target', v: String(sprint.orders_day_team ?? '—') },
      { l: 'Active goals', v: num(goalsAll.length) },
    ],
    updated: sprint._updated ?? null, source: 'Sprint settings + goals',
    table: goalsAll.length ? { title: 'Goals', head: ['Goal', 'Metric', 'Now', 'Target', 'Progress', 'Due'], rows: goalsAll.map((g) => [g.title || '—', g.metric || '', num(g.current), num(g.target), g.target ? pct((Number(g.current) - (Number(g.start_value) || 0)) / ((Number(g.target) - (Number(g.start_value) || 0)) || 1)) : '—', g.due || '']) } : undefined,
    notes: sprint.month && sprint.month !== month ? [{ kind: 'FACT', text: `Sprint target ${monthName(sprint.month)} er jonno set kora — ${monthName(month)} er target ekhono set hoy nai.` }] : [],
  };

  /* ---------- customers ---------- */
  const inboxCfg = get('inbox_config', 'kidscare') ?? {};
  const ib = await prisma.$queryRaw<{ status: string | null; n: bigint; last: string | null }[]>`SELECT data->>'status' AS status, count(*) AS n, max(data->>'ts') AS last FROM docs WHERE collection = 'inbox_messages' AND (business = 'kidscare' OR business IS NULL) AND data->>'ts' >= ${addDays(today, -7)} GROUP BY 1`.catch(() => []);
  const ibCount = (s: string) => Number(ib.find((x) => x.status === s)?.n ?? 0);
  const ibTotal = ib.reduce((a, x) => a + Number(x.n), 0);
  const ibLast = ib.map((x) => x.last).filter(Boolean).sort().at(-1) ?? null;
  const metaOk = hOk('meta_page');
  const inbox: Module = {
    id: 'inbox', n: 6, dept: 'customers', icon: 'MessageCircle', name: 'InboxPilot', sub: 'Messenger e AI reply', tab: 'inbox', job: 'inbox_import',
    status: !metaOk ? 'off' : ibCount('waiting') ? 'needs' : 'live', status_label: !metaOk ? 'Facebook Page connect baki' : ibCount('waiting') ? `${ibCount('waiting')} chat reply chay` : inboxCfg.ai_on ? 'AI reply on' : 'AI reply off',
    summary: metaOk ? `Last 7 days ${num(ibTotal)} message · ${ibCount('waiting')} waiting for team · AI ${inboxCfg.ai_on ? 'on' : 'off'}.` : 'Page token notun server e bosano hoy nai, tai message asche na.',
    kpis: [
      { l: 'Messages · 7d', v: num(ibTotal) },
      { l: 'Waiting for team', v: num(ibCount('waiting')), tone: ibCount('waiting') ? 'warn' : undefined },
      { l: 'Open', v: num(ibCount('open')) },
      { l: 'AI reply', v: inboxCfg.ai_on ? 'On' : 'Off' },
    ],
    updated: ibLast, source: 'Meta webhook → inbox_messages',
    fix: metaOk ? undefined : { label: 'Page connect koro', href: '/admin#integrations' },
  };

  const pcItems = (S.pc_items ?? []).filter((x) => !x.archived);
  const products: Module = {
    id: 'products', n: 7, dept: 'customers', icon: 'ShoppingBag', name: 'Products & prices', sub: 'Product list, dam, size', tab: 'product',
    status: pcItems.length ? 'manual' : 'off', status_label: pcItems.length ? `${pcItems.length} product` : 'Product nai',
    summary: `${pcItems.length} ta product er costing version ache.` + ((S.ib_products ?? []).length ? ` InboxPilot e ${(S.ib_products ?? []).length} ta product.` : ''),
    kpis: [{ l: 'Products', v: num(pcItems.length) }, { l: 'In InboxPilot', v: num((S.ib_products ?? []).length + (S.inbox_products ?? []).length) }],
    updated: pcItems.map((x) => x.updated_at).filter(Boolean).sort().at(-1) ?? null, source: 'pc_items',
    table: { title: 'Products', head: ['Product', 'বাংলা', 'Unit', 'Versions'], rows: pcItems.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((x) => [x.name, x.bn || '', x.unit || '', (x.history || []).length]) },
  };

  const funnelSteps = (S.funnel_steps ?? []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const funnel: Module = {
    id: 'funnel', n: 8, dept: 'customers', icon: 'Filter', name: 'Customer funnel', sub: 'Stranger theke regular customer', tab: 'funnel',
    status: funnelSteps.length ? 'manual' : 'off', status_label: `${funnelSteps.filter((s) => s.status === 'live' || s.status === 'done').length}/${funnelSteps.length} step live`,
    summary: funnelSteps.length ? funnelSteps.map((s) => s.stage).join(' → ') : 'Funnel step lekha hoy nai.',
    kpis: [{ l: 'Steps', v: num(funnelSteps.length) }, { l: 'Live', v: num(funnelSteps.filter((s) => s.status === 'live' || s.status === 'done').length) }],
    updated: funnelSteps.map((s) => s.updated_at).filter(Boolean).sort().at(-1) ?? null, source: 'funnel_steps',
    table: { title: 'Funnel', head: ['#', 'Stage', 'Audience', 'Offer', 'Status'], rows: funnelSteps.map((s, i) => [i + 1, s.stage || '', s.audience || '', s.offer || '', s.status || '']) },
  };

  /* ---------- marketing ---------- */
  const plDocs = (S.pl_kidscare ?? []).filter((d) => /^\d{4}-\d\d$/.test(d.id)).sort((a, b) => a.id.localeCompare(b.id));
  const adsDaily: Record<string, number> = Object.assign({}, ...plDocs.map((d) => d.ads_daily || {}));
  const adDays = Object.keys(adsDaily).sort();
  const lastAd = adDays.at(-1) ?? null;
  const ad30 = adDays.slice(-30);
  const rate = Number(get('settings', 'kidscare')?.usd_rate) || 122;
  const adsOk = hOk('meta_ads');
  const fresAds = freshness(lastAd, today);
  const ads: Module = {
    id: 'ads', n: 9, dept: 'marketing', icon: 'Megaphone', name: 'Meta ads', sub: 'Ad khoroch o result', tab: 'marketing',
    status: !adsOk && fresAds.tone !== 'live' ? 'off' : fresAds.tone, status_label: !adsOk && fresAds.tone !== 'live' ? 'Ads account connect baki' : fresAds.label,
    summary: lastAd ? `Last ${ad30.length} day ad spend $${sum(ad30.map((d) => ({ v: adsDaily[d] })), (x) => x.v).toFixed(0)} (≈ ${tk(sum(ad30.map((d) => ({ v: adsDaily[d] })), (x) => x.v) * rate)}). Data sesh ${short(lastAd)}.` : 'Ad spend data nai.',
    kpis: [
      { l: 'Spend · last 30 days of data', v: '$' + sum(ad30.map((d) => ({ v: adsDaily[d] })), (x) => x.v).toFixed(0), s: tk(sum(ad30.map((d) => ({ v: adsDaily[d] })), (x) => x.v) * rate) },
      { l: 'Avg / day', v: '$' + (sum(ad30.map((d) => ({ v: adsDaily[d] })), (x) => x.v) / (ad30.length || 1)).toFixed(1) },
      { l: unit ? `MER · ${monthName(unit.m)}` : 'MER', v: unit && unit.mer ? unit.mer.toFixed(2) : '—', s: unit ? `break-even ${unit.be.toFixed(2)}` : undefined },
      { l: 'USD rate', v: '৳' + rate },
    ],
    updated: lastAd, source: 'Meta Ads → P&L ads_daily',
    fix: adsOk ? undefined : { label: 'Meta Ads token bosao', href: '/admin#integrations' },
    chart: { title: 'Ad spend per day (USD)', labels: ad30.map(short), values: ad30.map((d) => Math.round((adsDaily[d] || 0) * 10) / 10), unit: '$' },
    notes: [{ kind: 'HYPOTHESIS', text: 'CPM/CTR er kono guarantee nai — ad result ager mash er sathe tulona kore decide koro.' }],
  };

  const socialAcc = S.social_accounts ?? [];
  const brokenAcc = socialAcc.filter((x) => x.health?.status === 'broken');
  const socialAlerts = (S.social_alerts ?? []).filter((x) => x.open);
  const posts = S.social_posts ?? [];
  const posts30 = posts.filter((x) => String(x.published_at || x.scheduled_at || x.created_at || '') >= addDays(today, -30));
  const scheduled = posts.filter((x) => x.status === 'scheduled');
  const social: Module = {
    id: 'social', n: 10, dept: 'marketing', icon: 'Share2', name: 'Social media', sub: 'Facebook, Instagram, YouTube, TikTok post', tab: 'social', href: '/social/kidscare', job: 'social_sync',
    status: !socialAcc.length ? 'off' : brokenAcc.length || socialAlerts.some((x) => x.severity === 'bad') ? 'error' : scheduled.length ? 'live' : 'manual',
    status_label: !socialAcc.length ? 'Account connect baki' : brokenAcc.length ? `${brokenAcc.length} account disconnect` : socialAlerts.length ? `${socialAlerts.length} alert` : `${socialAcc.length} account · ${scheduled.length} scheduled`,
    summary: socialAcc.length ? `Last 30 days ${posts30.length} post; ${scheduled.length} ta schedule kora.` : 'Kono social account connect kora nai — Social Media page e "Connect" koro.',
    kpis: [{ l: 'Accounts', v: num(socialAcc.length), s: brokenAcc.length ? `${brokenAcc.length} disconnect` : undefined, tone: brokenAcc.length ? 'bad' : undefined }, { l: 'Posts · 30d', v: num(posts30.length) }, { l: 'Scheduled', v: num(scheduled.length) }, { l: 'Open alerts', v: num(socialAlerts.length), tone: socialAlerts.length ? 'bad' : undefined }],
    table: socialAcc.length ? { title: 'Accounts · watchdog (proti 15 min)', head: ['Account', 'Platform', 'Status', 'Checked', 'Problem'], rows: socialAcc.map((x) => [x.name || x.id, x.network, x.health?.status === 'ok' ? 'OK' : x.health?.status === 'warn' ? 'Shiggiri shesh' : x.health?.status === 'broken' ? 'Disconnect' : 'Check hoy nai', x.health?.checked_at ? String(x.health.checked_at).slice(0, 16).replace('T', ' ') : '—', x.health?.error || '']) } : undefined,
    updated: posts.map((x) => x.updated_at).filter(Boolean).sort().at(-1) ?? null, source: 'Social Media (native)',
    fix: socialAcc.length ? undefined : { label: 'Account connect koro', href: '/social/kidscare' },
  };

  const ideas = S.ideas ?? [];
  const ideaStages = ideas.reduce((m: Record<string, number>, x) => ((m[x.stage || 'new'] = (m[x.stage || 'new'] || 0) + 1), m), {});
  const content: Module = {
    id: 'content', n: 11, dept: 'marketing', icon: 'PenLine', name: 'Content & ideas', sub: 'Post idea, video plan, hook', tab: 'content',
    status: ideas.length ? 'manual' : 'off', status_label: `${ideas.length} idea`,
    summary: ideas.length ? Object.entries(ideaStages).map(([k, v]) => `${v} ${k}`).join(' · ') : 'Kono idea save kora nai.',
    kpis: Object.entries(ideaStages).slice(0, 4).map(([k, v]) => ({ l: k, v: num(v) })),
    updated: ideas.map((x) => x.updated_at || x.created_at).filter(Boolean).sort().at(-1) ?? null, source: 'ideas',
    table: { title: 'Latest ideas', head: ['Idea', 'Type', 'Stage', 'Source'], rows: ideas.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 12).map((x) => [x.title || '—', x.type || '', x.stage || '', x.source || x.competitor || '']) },
  };

  const cw = (S.comp_weekly ?? []).sort((a, b) => String(b.week || b.id).localeCompare(String(a.week || a.id)));
  const compWatch = (S.comp_watch ?? []).filter((x) => x.active !== 'no');
  const competitors: Module = {
    id: 'competitors', n: 12, dept: 'marketing', icon: 'Binoculars', name: 'Competitors', sub: 'Ad Library o page watch', tab: 'marketing', job: 'competitor_weekly',
    status: cw.length ? freshness(cw[0].to || cw[0].created_at, today, 9).tone : 'off', status_label: cw.length ? freshness(cw[0].to || cw[0].created_at, today, 9).label : 'Report nai',
    summary: cw.length ? String(cw[0].summary || '').replace(/\s+/g, ' ').slice(0, 220) : `${compWatch.length} ta page watch e ache, weekly report ekhono hoy nai.`,
    kpis: [{ l: 'Watching', v: num(compWatch.length) }, { l: 'Weekly reports', v: num(cw.length) }, { l: 'Latest week', v: cw[0]?.label || cw[0]?.week || '—' }],
    updated: cw[0]?.created_at ?? null, source: 'comp_watch + comp_weekly',
    table: { title: 'Watch list', head: ['Name', 'Category', 'Page'], rows: compWatch.map((c) => [c.name || '', c.category || '', c.page ? String(c.page).replace(/^https?:\/\/(www\.)?/, '').split(/[?#]/)[0] : '']) },
  };

  /* ---------- money ---------- */
  const months = plMonthList(S, today);
  const prevMonth = months.filter((m) => m < month).at(-1);
  const plCur = plMonth(S, month);
  const plPrev = prevMonth ? plMonth(S, prevMonth) : null;
  const plRows = months.slice(-6).map((m) => plMonth(S, m));
  const lastPl = plDocs.at(-1);
  const pl: Module = {
    id: 'pl', n: 13, dept: 'money', icon: 'Scale', name: 'Profit & loss', sub: 'Mash er sales, cost, ad, net', tab: 'pl',
    status: plPrev && plPrev.sales ? (plCur.sales ? 'live' : 'stale') : 'off', status_label: plCur.sales ? 'Live · ' + monthName(month) : plPrev ? `Sesh: ${monthName(prevMonth!)}` : 'Data nai',
    summary: plPrev ? `${monthName(plPrev.m)}: sales ${tk(plPrev.sales)}, gross margin ${pct(plPrev.gm)}, ad ${tk(plPrev.ads.total)}, net ${tk(plPrev.net)}.` : 'P&L data nai.',
    kpis: plPrev ? [
      { l: `Sales · ${monthName(plPrev.m)}`, v: tk(plPrev.sales), s: plPrev.src },
      { l: 'Gross margin', v: pct(plPrev.gm), s: tk(plPrev.gross) },
      { l: 'Ads + fixed + daily', v: tk(plPrev.ads.total + plPrev.fx.total + plPrev.daily) },
      { l: 'Net profit', v: tk(plPrev.net), tone: plPrev.net >= 0 ? 'good' : 'bad' },
    ] : [],
    updated: lastPl?.asof ?? null, source: 'Sales export + Nuport + spend',
    chart: { title: 'Net profit by month', labels: plRows.map((r) => r.m), values: plRows.map((r) => Math.round(r.net)), unit: '৳' },
    table: { title: 'Last 6 months', head: ['Month', 'Sales', 'Product cost', 'Gross %', 'Ads', 'Fixed', 'Daily', 'Net', 'Source'], rows: plRows.slice().reverse().map((r) => [r.m, tk(r.sales), tk(r.cost), pct(r.gm), tk(r.ads.total), tk(r.fx.total), tk(r.daily), tk(r.net), r.est ? 'estimate' : 'export']) },
    notes: [{ kind: 'FACT', text: 'Sales export thakle sei mash er sales/cost export theke; na thakle Nuport delivered amount + ager 3 mash er cost ratio (estimate).' }],
  };

  const fixedActive = (S.fixed_costs ?? []).filter((f) => f.active !== 'no' && (!f.start_month || f.start_month <= month) && (!f.end_month || f.end_month >= month));
  const tx = (S.transactions ?? []).filter((t) => String(t.date || '').startsWith(month));
  const income = sum(tx.filter((t) => t.type === 'income'), (t) => t.amount);
  const expense = sum(tx.filter((t) => t.type === 'expense'), (t) => t.amount);
  const dues = (S.dues ?? []).filter((d) => d.status !== 'paid' && d.status !== 'done');
  const finance: Module = {
    id: 'finance', n: 14, dept: 'money', icon: 'Wallet', name: 'Cash & fixed costs', sub: 'Income, khoroch, baki', tab: 'finance',
    status: 'manual', status_label: `${fixedActive.length} fixed cost`,
    summary: `Fixed cost proti mash ${tk(sum(fixedActive, (f) => f.amount))}. ${monthName(month)} e income ${tk(income)}, khoroch ${tk(expense)}.` + (dues.length ? ` ${dues.length} ta due baki.` : ''),
    kpis: [{ l: 'Fixed cost / month', v: tk(sum(fixedActive, (f) => f.amount)) }, { l: 'Income · this month', v: tk(income) }, { l: 'Expense · this month', v: tk(expense) }, { l: 'Open dues', v: tk(sum(dues, (d) => d.amount)), s: `${dues.length} ta` }],
    updated: (S.fixed_costs ?? []).map((f) => f.updated_at).filter(Boolean).sort().at(-1) ?? null, source: 'fixed_costs + transactions + dues',
    table: { title: 'Fixed costs this month', head: ['Name', 'Category', 'Amount', 'Note'], rows: fixedActive.sort((a, b) => (b.amount || 0) - (a.amount || 0)).map((f) => [f.name || '', f.category || '', tk(f.amount), f.note || '']) },
  };

  const pcDoc = (S.product_costing ?? [])[0];
  const costing: Module = {
    id: 'costing', n: 15, dept: 'money', icon: 'Calculator', name: 'Product costing', sub: 'Kacha mal, packet, per kg cost', tab: 'costing',
    status: pcItems.length ? 'manual' : 'off', status_label: `${pcItems.length} item`,
    summary: `${pcItems.length} ta product er cost version rakha ache` + (pcDoc?.asof ? `; costing sheet ${short(String(pcDoc.asof).slice(0, 10))} er.` : '.'),
    kpis: [{ l: 'Items', v: num(pcItems.length) }, { l: 'Price versions', v: num(sum(pcItems, (x) => (x.history || []).length)) }],
    updated: pcDoc?.asof ?? null, source: 'pc_items + product_costing',
    table: lastPl?.items ? { title: 'Cost vs price (P&L sheet)', head: ['Item', 'Type', 'Cost', 'Price', 'Margin'], rows: (lastPl.items as R[]).map((x) => [x.name, x.type || '', tk(x.cost), tk(x.price), x.price ? pct((x.price - x.cost) / x.price) : '—']) } : undefined,
  };

  const spMonths = (S.spend_import ?? []).map((d) => d.id).concat((S.daily_spend ?? []).map((x) => String(x.date || '').slice(0, 7))).filter(Boolean).sort();
  const spLast = spMonths.at(-1) ?? month;
  const spItems = spendItems(S, spLast, 'kidscare').filter((x: R) => !x.excl);
  const spByCat: Record<string, number> = {};
  for (const x of spItems as R[]) spByCat[x.category || "other"] = (spByCat[x.category || "other"] || 0) + (Number(x.amount) || 0);
  const pack = (S.kc_packing ?? []).sort((a, b) => a.id.localeCompare(b.id)).at(-1);
  const spend: Module = {
    id: 'spend', n: 16, dept: 'money', icon: 'Receipt', name: 'Daily spend & packing', sub: 'Din er khoroch, packing kg', tab: 'spend',
    status: freshness(spLast + '-28', today, 10).tone === 'live' ? 'live' : 'stale', status_label: `Sesh: ${monthName(spLast)}`,
    summary: `${monthName(spLast)}: daily khoroch ${tk(sum(spItems, (x: R) => x.amount))} (${spItems.length} entry).` + (pack ? ` Packing ${monthName(pack.id)}: ${num(pack.total_kg)} kg, value ${tk(pack.est_value)}.` : ''),
    kpis: [
      { l: `Spend · ${monthName(spLast)}`, v: tk(sum(spItems, (x: R) => x.amount)), s: `${spItems.length} entry` },
      ...(pack ? [{ l: `Packed · ${monthName(pack.id)}`, v: num(pack.total_kg) + ' kg', s: tk(pack.est_value) }, { l: 'Return', v: tk(pack.ret_value), s: num(pack.ret_total) + ' kg' }] : []),
    ],
    updated: pack?.asof ?? null, source: 'spend_import + daily_spend + kc_packing',
    table: { title: `Spend by category · ${monthName(spLast)}`, head: ['Category', 'Amount'], rows: Object.entries(spByCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, tk(v)]) },
  };

  /* ---------- team & operations ---------- */
  const staff = get('sales_team', 'staff') ?? {};
  const people: R[] = Array.isArray(staff.people) ? staff.people : [];
  const dayOf = (pp: R) => (Array.isArray(pp.days) ? pp.days.find((d: R) => d.date === today) : null);
  const present = people.filter((pp) => dayOf(pp)?.in).length;
  const attendance: Module = {
    id: 'attendance', n: 17, dept: 'team', icon: 'CalendarCheck', name: 'Attendance', sub: 'Hajira, office time, fine', tab: 'attendance',
    status: freshness(staff.asof, today).tone, status_label: freshness(staff.asof, today).label,
    summary: people.length ? `${people.length} jon staff · aaj ${present} jon in korse.` : 'Daily report sheet theke staff ase nai.',
    kpis: [{ l: 'Staff', v: num(people.length) }, { l: 'In today', v: num(present), tone: people.length && present < people.length ? 'warn' : undefined }, { l: 'Month', v: staff.month ? monthName(staff.month) : '—' }],
    updated: staff.asof ?? null, source: 'Team daily report sheet',
    table: people.length ? { title: 'Today', head: ['Name', 'In', 'Out'], rows: people.map((pp) => [pp.name || '—', dayOf(pp)?.in || '—', dayOf(pp)?.out || '—']) } : undefined,
  };

  const team: Module = {
    id: 'team', n: 18, dept: 'team', icon: 'Users', name: 'Team', sub: 'Ke ki kore, salary', tab: 'team',
    status: (S.team ?? []).length || reps.length ? 'manual' : 'off', status_label: `${Math.max((S.team ?? []).length, people.length)} jon`,
    summary: reps.length ? `Call team: ${reps.join(', ')}.` : 'Team list khali.',
    kpis: [{ l: 'Call reps', v: num(reps.length) }, { l: 'Staff (sheet)', v: num(people.length) }, { l: 'Salary / month', v: tk(sum(S.team ?? [], (x) => x.salary)) }],
    updated: null, source: 'team + sprint settings',
    table: (S.team ?? []).length ? { title: 'Team', head: ['Name', 'Role', 'Salary'], rows: (S.team ?? []).map((x) => [x.name, x.role || '', tk(x.salary)]) } : undefined,
  };

  const tasks = S.tasks ?? [];
  const openTasks = tasks.filter((t) => !t.done);
  const overdue = openTasks.filter((t) => t.date && t.date < today);
  const doneWeek = tasks.filter((t) => t.done && String(t.done_at || t.updated_at || '') >= addDays(today, -7));
  const operations: Module = {
    id: 'operations', n: 19, dept: 'team', icon: 'ListChecks', name: 'Tasks & operations', sub: 'Kaj, deadline, SOP', tab: 'operations',
    status: overdue.length ? 'needs' : 'manual', status_label: overdue.length ? `${overdue.length} overdue` : `${openTasks.length} open`,
    summary: `${openTasks.length} open task, ${overdue.length} ta deadline par, ei shoptahe ${doneWeek.length} ta done.`,
    kpis: [{ l: 'Open', v: num(openTasks.length) }, { l: 'Overdue', v: num(overdue.length), tone: overdue.length ? 'bad' : undefined }, { l: 'Done · 7d', v: num(doneWeek.length), tone: 'good' }],
    updated: tasks.map((t) => t.updated_at).filter(Boolean).sort().at(-1) ?? null, source: 'tasks',
    table: { title: 'Open tasks (oldest deadline first)', head: ['Task', 'Owner', 'Due', 'Priority'], rows: openTasks.sort((a, b) => String(a.date || '9').localeCompare(String(b.date || '9'))).slice(0, 15).map((t) => [t.title || '—', t.owner || '', t.date || '', t.priority || '']) },
  };

  const upcoming = [...(S.upcoming ?? []), ...openTasks.filter((t) => t.date)].filter((x) => { const d = String(x.date || x.due || ''); return d >= today && d <= addDays(today, 14); });
  const calendar: Module = {
    id: 'calendar', n: 20, dept: 'team', icon: 'CalendarDays', name: 'Calendar', sub: 'Samner 14 din', tab: 'calendar',
    status: 'manual', status_label: `${upcoming.length} ta samne`,
    summary: upcoming.length ? `Samner 14 din e ${upcoming.length} ta kaj/date.` : 'Samner 14 din e kichu nai.',
    kpis: [{ l: 'Next 14 days', v: num(upcoming.length) }],
    updated: null, source: 'tasks + upcoming',
    table: { title: 'Next 14 days', head: ['Date', 'What'], rows: upcoming.sort((a, b) => String(a.date || a.due).localeCompare(String(b.date || b.due))).map((x) => [x.date || x.due, x.title || x.name || '—']) },
  };

  /* ---------- AI & settings ---------- */
  const kcBots = (S.bot_tasks ?? []).filter((t) => t.business === 'kidscare');
  const ai: Module = {
    id: 'ai', n: 21, dept: 'tools', icon: 'Bot', name: 'AI assistant & bots', sub: 'Kids Care er data diye proshno', tab: 'ai',
    status: hOk('anthropic') ? 'live' : 'off', status_label: hOk('anthropic') ? 'Claude connected' : 'AI key nai',
    summary: `${kcBots.length} ta bot kaj Kids Care er jonno deya hoyeche; ${kcBots.filter((t) => t.status === 'needs_input').length} ta tomar uttor chay.`,
    kpis: [{ l: 'Bot tasks', v: num(kcBots.length) }, { l: 'Running', v: num(kcBots.filter((t) => t.status === 'working').length) }, { l: 'Need you', v: num(kcBots.filter((t) => t.status === 'needs_input').length) }],
    updated: kcBots.map((t) => t.updated_at).filter(Boolean).sort().at(-1) ?? null, source: 'Claude + bot server',
  };

  const connIds = ['nuport', 'sheets', 'meta_page', 'meta_ads', 'social', 'ga4_kidscare', 'anthropic'];
  const conns = connIds.map((id) => hc(id)).filter(Boolean) as NonNullable<ReturnType<typeof hc>>[];
  const settings: Module = {
    id: 'settings', n: 22, dept: 'tools', icon: 'Settings', name: 'Connections & settings', sub: 'Kon data kothay theke ase', tab: 'settings',
    status: conns.every((c) => c.status === 'ok') ? 'live' : conns.some((c) => c.status === 'bad') ? 'error' : 'needs', status_label: `${conns.filter((c) => c.status === 'ok').length}/${conns.length} connected`,
    summary: conns.filter((c) => c.status !== 'ok').map((c) => c.name.split(' (')[0]).join(', ') + (conns.some((c) => c.status !== 'ok') ? ' connect baki.' : 'Sob connected.'),
    kpis: [{ l: 'Connected', v: `${conns.filter((c) => c.status === 'ok').length}/${conns.length}` }],
    updated: health?.checked_at ?? null, source: 'Health check (hourly)', fix: { label: 'Admin → Integrations', href: '/admin#integrations' },
    table: { title: 'Kids Care connections', head: ['Service', 'Status', 'Note'], rows: conns.map((c) => [c.name, c.status === 'ok' ? 'Connected' : c.status === 'off' ? 'Not set' : c.status === 'warn' ? 'Check' : 'Error', c.summary.slice(0, 120)]) },
  };

  const depts: Dept[] = [
    { id: 'sales', name: 'Sales & orders', blurb: 'Aaj koto bikri, kon order kothay, call team kemon cholche', color: '#C9661C', modules: [overview, orders, callsMod, growth, goals] },
    { id: 'customers', name: 'Customers', blurb: 'Messenger, product, customer journey', color: '#3266d6', modules: [inbox, products, funnel] },
    { id: 'marketing', name: 'Marketing & content', blurb: 'Ad khoroch, social post, idea, competitor', color: '#8b6ef0', modules: [ads, social, content, competitors] },
    { id: 'money', name: 'Money', blurb: 'Lav-khoti, cost, khoroch', color: '#22a55a', modules: [pl, finance, costing, spend] },
    { id: 'team', name: 'Team & operations', blurb: 'Hajira, team, kaj, calendar', color: '#d98a14', modules: [attendance, team, operations, calendar] },
    { id: 'tools', name: 'AI & settings', blurb: 'Bot, AI assistant, connection', color: '#6b6f68', modules: [ai, settings] },
  ];
  const all = depts.flatMap((d) => d.modules);

  /* ---------- decisions ---------- */
  const decisions: Decision[] = [];
  for (const t of kcBots.filter((x) => x.status === 'needs_input')) decisions.push({ id: 'bot:' + t.id, kind: 'bot', title: `${t.bot_name} uttor chay`, text: String(t.question || t.input || '').slice(0, 220), at: t.updated_at, task: t.id, module: t.module });
  for (const m of all.filter((x) => x.status === 'stale' || x.status === 'off' || x.status === 'error')) {
    if (!m.fix && !m.job) continue;
    decisions.push({ id: 'data:' + m.id, kind: 'data', title: `${m.name}: ${m.status_label}`, text: m.notes?.find((n) => n.kind === 'FACT')?.text || m.summary, module: m.id, at: m.updated, action: m.fix ? { label: m.fix.label, href: m.fix.href } : { label: 'Run now', job: m.job } });
  }
  for (const a of socialAlerts) decisions.push({ id: 'social:' + a.key, kind: 'data', title: a.title, text: a.message, module: 'social', at: a.first_at, action: { label: 'Social e thik koro', href: '/social/kidscare' } });
  if (overdue.length) decisions.push({ id: 'goal:overdue', kind: 'goal', title: `${overdue.length} ta task deadline par hoye geche`, text: overdue.slice(0, 3).map((t) => t.title).join(' · '), module: 'operations', action: { label: 'Dekho', href: '/workspace/kidscare/m/operations' } });

  const counts = { live: all.filter((m) => m.status === 'live').length, manual: all.filter((m) => m.status === 'manual').length, stale: all.filter((m) => m.status === 'stale').length, off: all.filter((m) => m.status === 'off' || m.status === 'error').length, needs: decisions.length };
  const brief = (lastCall ? `${short(lastCall.date)} e call team ${num(lastCall.calls)} call kore ${num(lastCall.orders)} order peyeche. ` : '') +
    `${counts.live} ta module live data te cholche, ${counts.stale} ta te data purono, ${counts.off} ta connect baki` + (decisions.length ? `, ${decisions.length} ta jinish e tomar decision lagbe.` : '.');

  return { business: { id: 'kidscare', name: 'Kids Care BD', color: '#C9661C' }, today, brief, counts, total: all.length, depts, decisions, health_at: health?.checked_at ?? null };
}

export type KidsCareCenter = Awaited<ReturnType<typeof kidscareCenter>>;
