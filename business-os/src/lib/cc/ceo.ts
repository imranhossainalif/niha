// CEO view: every business side by side — revenue, expense, profit, cash, assets, loans, and the owner's time against
// the money it brings. Numbers come from our records where they exist (Kids Care P&L, fixed costs, transactions, loans);
// anything we do not have is typed in once a month (ceo_month) and assets are a simple list (assets).
import { db } from '../db';
import type { Principal } from '../access';
import { BIZ } from '../business';
import { bdToday, addDays } from '../time';
import { plMonth, plFixed, type State } from '../calc/pl';

type R = Record<string, any>;
export type MonthDoc = { business: string; month: string; revenue?: number | null; expense?: number | null; hours_week?: number | null; note?: string; updated_at?: string };
export type Asset = { id?: string; business: string; name: string; kind: AssetKind; value: number; note?: string; updated_at?: string };
export type AssetKind = 'cash' | 'bank' | 'mobile' | 'inventory' | 'equipment' | 'receivable' | 'digital' | 'other';
export const ASSET_KINDS: { id: AssetKind; label: string; liquid: boolean }[] = [
  { id: 'cash', label: 'Cash (hate)', liquid: true }, { id: 'bank', label: 'Bank', liquid: true }, { id: 'mobile', label: 'bKash / Nagad', liquid: true },
  { id: 'inventory', label: 'Stock / malpotro', liquid: false }, { id: 'equipment', label: 'Jontropati / furniture', liquid: false },
  { id: 'receivable', label: 'Pawna taka (receivable)', liquid: false }, { id: 'digital', label: 'Website / domain / channel', liquid: false }, { id: 'other', label: 'Onnanno', liquid: false },
];

const COLS = ['pl_kidscare', 'sales_daily', 'fixed_costs', 'transactions', 'spend_import', 'daily_spend', 'pc_items', 'product_costing', 'settings'];
const months = (today: string, n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - (n - 1 - i), 1)); return d.toISOString().slice(0, 7); });

/** Auto revenue/expense for one business and month from our own records; null when we have nothing for it. */
function autoMonth(S: State, biz: string, m: string): { revenue: number | null; expense: number | null; src: string } {
  if (biz === 'kidscare') {
    const pl = plMonth(S, m);
    if (pl.sales || pl.cost || pl.fx.total) return { revenue: pl.sales || null, expense: Math.round(pl.cost + pl.ads.total + pl.fx.total + pl.daily) || null, src: 'Kids Care P&L · ' + pl.src };
    return { revenue: null, expense: null, src: 'Data nai' };
  }
  const fx = plFixed(S, m, biz);
  const income = (S.transactions ?? []).filter((t) => t.business === biz && String(t.date || '').startsWith(m) && (t.type === 'income' || t.kind === 'income' || Number(t.amount) > 0 && t.direction === 'in')).reduce((a, t) => a + Math.abs(Number(t.amount) || 0), 0);
  return { revenue: income || null, expense: fx.total || null, src: fx.total || income ? 'Fixed cost + transactions' : 'Data nai' };
}

export async function ceoView(p: Principal) {
  const today = bdToday(), month = today.slice(0, 7), last6 = months(today, 6);
  const store = db(p);
  const S: State = {};
  await Promise.all(COLS.map(async (c) => { S[c] = (await store.collection(c).limit(5000).get().catch(() => [])).map((r) => ({ id: r.id, ...(r.data as R) })); }));
  const [monthDocs, assets, loans, dues, tasks, bots] = await Promise.all([
    store.collection('ceo_month').limit(2000).get().catch(() => []),
    store.collection('assets').limit(2000).get().catch(() => []),
    store.collection('loans').limit(1000).get().catch(() => []),
    store.collection('dues').limit(1000).get().catch(() => []),
    store.collection('tasks').where('done', '==', true).limit(6000).get().catch(() => []),
    store.collection('bot_tasks').orderBy('created_at', 'desc').limit(1000).get().catch(() => []),
  ]);
  const md = new Map(monthDocs.map((r) => [r.id, r.data as unknown as MonthDoc]));
  const A = assets.map((r) => ({ id: r.id, ...(r.data as unknown as Asset) }));
  const L = loans.map((r) => ({ id: r.id, ...(r.data as R) }) as R).filter((l) => l.status !== 'closed' && l.status !== 'paid' && (Number(l.outstanding) || 0) > 0);
  const D = dues.map((r) => r.data as R).filter((d) => d.status !== 'paid' && d.status !== 'done');
  const since30 = addDays(today, -30);
  const in30 = addDays(today, 30);

  const rows = BIZ.map((b) => {
    const trend = last6.map((m) => {
      const man = md.get(b.id + '_' + m);
      const au = autoMonth(S, b.id, m);
      const revenue = man?.revenue ?? au.revenue, expense = man?.expense ?? au.expense;
      return { m, revenue, expense, profit: revenue == null && expense == null ? null : (revenue ?? 0) - (expense ?? 0), manual: { revenue: man?.revenue != null, expense: man?.expense != null }, src: au.src };
    });
    const cur = trend[trend.length - 1];
    const prev = trend[trend.length - 2];
    const mine = A.filter((a) => a.business === b.id);
    const cash = mine.filter((a) => ASSET_KINDS.find((k) => k.id === a.kind)?.liquid).reduce((s, a) => s + (Number(a.value) || 0), 0);
    const assetTotal = mine.reduce((s, a) => s + (Number(a.value) || 0), 0);
    const bl = L.filter((l) => (l.business || 'personal') === b.id);
    const loanOut = bl.reduce((s, l) => s + (Number(l.outstanding) || 0), 0);
    const nextDue = bl.map((l) => String(l.next_due || '')).filter((d) => d && d >= today).sort()[0] ?? null;
    const dueSoon = bl.filter((l) => l.next_due && l.next_due >= today && l.next_due <= in30).length;
    const payable = D.filter((d) => d.business === b.id && d.direction !== 'in').reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const hours = md.get(b.id + '_' + month)?.hours_week ?? md.get(b.id + '_' + (prev?.m ?? ''))?.hours_week ?? null;
    const done30 = tasks.filter((t) => (t.data as R).business === b.id && String((t.data as R).done_at || '').slice(0, 10) >= since30).length;
    const bot30 = bots.filter((t) => (t.data as R).business === b.id && String((t.data as R).created_at || '').slice(0, 10) >= since30).length;
    const perHour = hours && cur.profit != null ? Math.round(cur.profit / (hours * 4.33)) : null;
    return {
      id: b.id, name: b.name, color: b.color, month, revenue: cur.revenue, expense: cur.expense, profit: cur.profit, manual: cur.manual, src: cur.src,
      prevProfit: prev?.profit ?? null, trend, cash, assets: assetTotal, assetList: mine, loanOut, loans: bl.length, nextDue, dueSoon, payable,
      hours, perHour, done30, bot30, note: md.get(b.id + '_' + month)?.note ?? '',
    };
  });

  const sum = (k: 'revenue' | 'expense' | 'profit' | 'cash' | 'assets' | 'loanOut' | 'payable') => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const hoursTotal = rows.reduce((s, r) => s + (r.hours || 0), 0);
  const loansDue = L.filter((l) => l.next_due && l.next_due >= today && l.next_due <= in30).map((l) => ({ lender: String(l.lender || '—'), business: String(l.business || 'personal'), next_due: String(l.next_due), outstanding: Number(l.outstanding) || 0 })).sort((a, b) => a.next_due.localeCompare(b.next_due));
  return {
    today, month, months: last6, rows,
    totals: { revenue: sum('revenue'), expense: sum('expense'), profit: sum('profit'), cash: sum('cash'), assets: sum('assets'), loanOut: sum('loanOut'), payable: sum('payable'), hours: hoursTotal, netWorth: sum('assets') - sum('loanOut') - sum('payable') },
    loansDue, kinds: ASSET_KINDS,
  };
}
export type CeoView = Awaited<ReturnType<typeof ceoView>>;

/** revenue/profit of the current month per business, for KPI auto values. */
export async function moneyThisMonth(p: Principal) {
  const v = await ceoView(p);
  return Object.fromEntries(v.rows.map((r) => [r.id, { revenue: r.revenue, profit: r.profit }]));
}
