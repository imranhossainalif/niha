// Scorecard: 3-5 key numbers (KPI) per business, each with a target. A KPI is either counted from our own records
// ("auto") or typed in by hand. Targets are always the owner's own numbers: seeded KPIs start without a target.
import { db } from '../db';
import { SYSTEM, type Principal } from '../access';
import { BIZ } from '../business';
import { bdToday, addDays } from '../time';
import { dayOf } from '../outreach/core';

export type Unit = '৳' | '#' | '%' | 'h';
export type Period = 'day' | 'week' | 'month';
export type KpiDoc = {
  business: string; name: string; unit: Unit; period: Period; direction: 'up' | 'down';
  target: number | null; current: number | null; auto: AutoKey | null; note?: string; order: number;
  updated_at: string; history?: { d: string; v: number }[];
};
export type KpiRow = KpiDoc & { id: string; value: number | null; asof: string | null; source: string; status: 'good' | 'warn' | 'bad' | 'none'; expected: number | null };

export const AUTO = {
  kc_orders_day: { label: 'Call team er order (shesh din)', unit: '#' as Unit, period: 'day' as Period },
  kc_calls_day: { label: 'Call (shesh din)', unit: '#' as Unit, period: 'day' as Period },
  kc_sales_month: { label: 'Delivered sale ei mash e (Nuport)', unit: '৳' as Unit, period: 'month' as Period },
  revenue_month: { label: 'Ay ei mash e (CEO view)', unit: '৳' as Unit, period: 'month' as Period },
  profit_month: { label: 'Profit ei mash e (CEO view)', unit: '৳' as Unit, period: 'month' as Period },
  tasks_done_week: { label: 'Kaj shesh (7 din)', unit: '#' as Unit, period: 'week' as Period },
  social_posts_week: { label: 'Social post (7 din)', unit: '#' as Unit, period: 'week' as Period },
  or_reach_day: { label: 'Outreach: aj koto jon er kache gelam', unit: '#' as Unit, period: 'day' as Period },
  or_replies_week: { label: 'Outreach: reply (7 din)', unit: '#' as Unit, period: 'week' as Period },
  or_meetings_month: { label: 'Outreach: meeting ei mash e', unit: '#' as Unit, period: 'month' as Period },
  or_won_month: { label: 'Outreach: notun client ei mash e', unit: '#' as Unit, period: 'month' as Period },
} as const;
export type AutoKey = keyof typeof AUTO;

type Seed = Omit<KpiDoc, 'updated_at' | 'target' | 'current' | 'order'>;
const S = (business: string, name: string, unit: Unit, period: Period, auto: AutoKey | null = null, direction: 'up' | 'down' = 'up', note = ''): Seed => ({ business, name, unit, period, auto, direction, note });
const SEEDS: Seed[] = [
  S('kidscare', 'Daily order', '#', 'day', 'kc_orders_day'),
  S('kidscare', 'Daily call', '#', 'day', 'kc_calls_day'),
  S('kidscare', 'Monthly sale', '৳', 'month', 'revenue_month'),
  S('kidscare', 'Ad khoroch / order', '৳', 'month', null, 'down', 'Ads manager theke: mash er ad spend ÷ order'),
  S('kidscare', 'Repeat customer', '%', 'month', null, 'up', 'Ei mash er order er koto % purono customer'),
  S('lrf', 'Protidin outreach', '#', 'day', 'or_reach_day'),
  S('lrf', 'Reply (soptahe)', '#', 'week', 'or_replies_week'),
  S('lrf', 'Meeting (mashe)', '#', 'month', 'or_meetings_month'),
  S('lrf', 'Notun client (mashe)', '#', 'month', 'or_won_month'),
  S('lrf', 'Monthly revenue (MRR)', '৳', 'month', 'revenue_month'),
  S('localservicehq', 'Notun listing (soptahe)', '#', 'week'),
  S('localservicehq', 'Organic visitor (mashe)', '#', 'month'),
  S('localservicehq', 'Monthly revenue', '৳', 'month', 'revenue_month'),
  S('itevs', 'Notun lead (soptahe)', '#', 'week'),
  S('itevs', 'Proposal pathano (soptahe)', '#', 'week'),
  S('itevs', 'Website bikri (mashe)', '#', 'month'),
  S('itevs', 'Monthly revenue', '৳', 'month', 'revenue_month'),
];
for (const b of ['insafia', 'personalbrand', 'hajj', 'others']) SEEDS.push(S(b, 'Social post (soptahe)', '#', 'week', 'social_posts_week'), S(b, 'Kaj shesh (soptahe)', '#', 'week', 'tasks_done_week'), S(b, 'Monthly revenue', '৳', 'month', 'revenue_month'));
SEEDS.push(S('personal', 'Kaj shesh (soptahe)', '#', 'week', 'tasks_done_week'));

async function seedOnce() {
  const flag = db(SYSTEM).collection('cc_flags').doc('kpi_seeded');
  if (await flag.get()) return;
  const now = new Date().toISOString();
  let order = 0;
  for (const s of SEEDS) await db(SYSTEM).collection('kpis').add({ ...s, target: null, current: null, order: order++, updated_at: now });
  await flag.set({ at: now });
}

type R = Record<string, any>;
/** Counts for every auto KPI of every business, read once. `revenue`/`profit` come from the CEO view (passed in to avoid a cycle). */
async function autoValues(p: Principal, money: Record<string, { revenue: number | null; profit: number | null }>) {
  const store = db(p);
  const today = bdToday(), month = today.slice(0, 7), wk = addDays(today, -6);
  const [calls, sales, tasks, posts, acts] = await Promise.all([
    store.collection('calls_daily').orderBy('date', 'desc').limit(3).get().catch(() => []),
    store.collection('sales_daily').where('business', '==', 'kidscare').orderBy('date', 'desc').limit(40).get().catch(() => []),
    store.collection('tasks').where('done', '==', true).limit(5000).get().catch(() => []),
    store.collection('social_posts').limit(3000).get().catch(() => []),
    store.collection('outreach_activities').limit(20000).get().catch(() => []),
  ]);
  const lastCall = calls.map((r) => r.data as R).find((r) => r.date);
  const salesMonth = sales.map((r) => r.data as R).filter((r) => String(r.date).startsWith(month));
  const out: Record<string, Partial<Record<AutoKey, { v: number; asof: string | null }>>> = {};
  const put = (b: string, k: AutoKey, v: number, asof: string | null) => ((out[b] ||= {})[k] = { v, asof });
  if (lastCall) { put('kidscare', 'kc_orders_day', Number(lastCall.orders) || 0, lastCall.date); put('kidscare', 'kc_calls_day', Number(lastCall.calls) || 0, lastCall.date); }
  if (salesMonth.length) put('kidscare', 'kc_sales_month', salesMonth.reduce((a, r) => a + (Number(r.delivered_amount) || 0), 0), salesMonth.map((r) => r.date).sort().at(-1));
  for (const b of BIZ) {
    const done = tasks.map((r) => r.data as R).filter((t) => t.business === b.id && t.done_at && String(t.done_at).slice(0, 10) >= wk).length;
    put(b.id, 'tasks_done_week', done, today);
    const ps = posts.map((r) => r.data as R).filter((x) => x.business === b.id && x.status === 'published' && String(x.published_at || x.updated_at || '').slice(0, 10) >= wk).length;
    put(b.id, 'social_posts_week', ps, today);
    const m = money[b.id];
    if (m?.revenue != null) put(b.id, 'revenue_month', m.revenue, month);
    if (m?.profit != null) put(b.id, 'profit_month', m.profit, month);
  }
  const A = acts.map((r) => r.data as R);
  const reach = new Set(A.filter((a) => a.day === today && ['connect', 'engage', 'msg', 'message', 'comment', 'like', 'follow'].some((t) => String(a.type).includes(t))).map((a) => a.prospect));
  put('lrf', 'or_reach_day', reach.size, today);
  put('lrf', 'or_replies_week', A.filter((a) => a.type === 'reply' && a.day >= wk).length, today);
  put('lrf', 'or_meetings_month', A.filter((a) => a.type === 'meeting' && String(a.day).startsWith(month)).length, today);
  put('lrf', 'or_won_month', A.filter((a) => a.type === 'won' && String(a.day || dayOf(a.at)).startsWith(month)).length, today);
  return out;
}

/** Pace for cumulative KPIs: how much of a weekly/monthly target should be done by today. */
function expectedNow(k: KpiDoc, today: string) {
  if (k.target == null) return null;
  if (k.period === 'day' || k.direction === 'down' || k.unit === '%') return k.target;
  if (k.period === 'week') return k.target; // 7-day rolling count
  const d = Number(today.slice(8, 10)), days = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate();
  return Math.round((k.target * d) / days);
}

export function kpiStatus(value: number | null, expected: number | null, dir: 'up' | 'down'): KpiRow['status'] {
  if (value == null || expected == null || expected <= 0) return 'none';
  const r = dir === 'up' ? value / expected : expected / Math.max(value, 1e-9);
  return r >= 1 ? 'good' : r >= 0.8 ? 'warn' : 'bad';
}

export async function listKpis(p: Principal, money: Record<string, { revenue: number | null; profit: number | null }> = {}, business?: string): Promise<KpiRow[]> {
  await seedOnce();
  const today = bdToday();
  const [rows, auto] = await Promise.all([db(p).collection('kpis').limit(500).get(), autoValues(p, money)]);
  return rows.map((r) => ({ id: r.id, ...(r.data as unknown as KpiDoc) }))
    .filter((k) => !business || k.business === business)
    .map((k) => {
      const a = k.auto ? auto[k.business]?.[k.auto] : undefined;
      const value = a ? a.v : k.current ?? null;
      const expected = expectedNow(k, today);
      return { ...k, value, asof: a ? a.asof : k.current != null ? k.updated_at : null, source: k.auto ? AUTO[k.auto]?.label ?? k.auto : 'Hate lekha', expected, status: kpiStatus(value, expected, k.direction) };
    })
    .sort((a, b) => a.order - b.order);
}
