import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Megaphone, Target, ListChecks, Users, Lightbulb, AlertTriangle, ShoppingBag } from 'lucide-react';
import { BIZ } from '@/lib/business';
import { prisma } from '@/lib/prisma';
import { sessionPrincipal } from '@/lib/session';
import { allowedBusinesses } from '@/lib/access';
import { bdToday, daysTo } from '@/lib/time';
import { db } from '@/lib/db';
import { LegacyFrame, tabsForBiz } from '@/components/cc/LegacyFrame';
import { kidscareCenter } from '@/lib/cc/workspace/kidscare';
import { WorkspaceHome } from '@/components/cc/workspace/WorkspaceHome';

export const dynamic = 'force-dynamic';

const tk = (n: number) => '৳' + Math.round(n).toLocaleString('en-IN');

export default async function Workspace({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const b = BIZ.find((x) => x.id === id);
  if (!b) notFound();
  const p = await sessionPrincipal();
  if (!p || p.kind !== 'user') redirect('/login');
  const allowed = allowedBusinesses(p);
  if (allowed && !allowed.includes(id)) redirect('/dashboard');
  if (id === 'kidscare') {
    // New workspace: every old tab is a module page. Old ?tab= links land on the matching module.
    const d = await kidscareCenter(p);
    if (tab) {
      const m = d.depts.flatMap((x) => x.modules).find((x) => x.tab === tab);
      redirect(`/workspace/kidscare/m/${m?.id ?? 'overview'}`);
    }
    return <WorkspaceHome d={d} />;
  }
  const tabs = tabsForBiz(id);
  const cur = tabs.find((t) => t[0] === tab)?.[0] ?? 'briefing';

  // Real numbers for this business (FACT: counted from its own records).
  const counts = Object.fromEntries((await prisma.$queryRaw<{ collection: string; n: bigint }[]>`SELECT collection, count(*) AS n FROM docs WHERE business = ${id} GROUP BY collection`).map((r) => [r.collection, Number(r.n)]));
  const store = db(p);
  const open = (await store.collection('tasks').where('business', '==', id).where('done', '==', false).limit(3000).get()).length;
  let sales: { orders: number; amount: number } | null = null;
  if (id === 'kidscare') {
    const today = bdToday();
    const rows = (await store.collection('sales_daily').where('business', '==', 'kidscare').orderBy('date', 'desc').limit(40).get()).map((r) => r.data as Record<string, number & string>).filter((r) => daysTo(String(r.date), today) > -31 && daysTo(String(r.date), today) <= 0);
    sales = { orders: rows.reduce((a, r) => a + (Number(r.orders) || 0), 0), amount: rows.reduce((a, r) => a + (Number(r.sales_amount ?? r.amount) || 0), 0) };
  }
  const stats = [
    { icon: ListChecks, l: 'Open tasks', v: open },
    sales ? { icon: ShoppingBag, l: 'Orders · 30 days', v: sales.orders } : { icon: Users, l: 'Leads', v: counts.leads ?? 0 },
    sales ? { icon: ShoppingBag, l: 'Sales · 30 days', v: sales.amount ? tk(sales.amount) : '—' } : { icon: Users, l: 'Clients', v: counts.clients ?? 0 },
    { icon: Lightbulb, l: 'Ideas', v: counts.ideas ?? 0 },
    { icon: AlertTriangle, l: 'Issues', v: counts.issues ?? 0 },
  ];
  return (
    <>
      <div className="cc-head">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ width: 14, height: 14, borderRadius: 5, background: b.color }} />{b.name}</h1>
          <p><span className="cc-live-dot" />All of this business's data and tabs. Live.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href={`/workspace/${id}?tab=social`} className="cc-btn"><Megaphone />Social Media</Link>
          {id === 'lrf' && <Link href="/outreach" className="cc-btn"><Target />Outreach CRM</Link>}
        </div>
      </div>
      <div className="cc-g4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
        {stats.map((s) => (
          <div key={s.l} className="cc-card cc-stat" style={{ padding: 14 }}><div className="cc-stat-ic t-grey" style={{ width: 42, height: 42 }}><s.icon size={19} strokeWidth={1.8} /></div><div><div className="cc-stat-l">{s.l}</div><div className="cc-stat-v" style={{ fontSize: 24 }}>{s.v}</div></div></div>
        ))}
      </div>
      <div className="cc-tabs" style={{ overflowX: 'auto', flexWrap: 'nowrap', maxWidth: '100%' }}>
        {tabs.map(([t, l]) => <Link key={t} href={`/workspace/${id}?tab=${t}`} className={t === cur ? 'on' : ''} prefetch={false}>{l}</Link>)}
      </div>
      <LegacyFrame route={`biz:${id}/${cur}`} title={`${b.name} · ${cur}`} />
    </>
  );
}
