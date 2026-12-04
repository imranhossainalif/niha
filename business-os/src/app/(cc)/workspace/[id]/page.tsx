import { notFound, redirect } from 'next/navigation';
import { BIZ } from '@/lib/business';
import { sessionPrincipal } from '@/lib/session';
import { allowedBusinesses, isFull } from '@/lib/access';
import { kidscareCenter } from '@/lib/cc/workspace/kidscare';
import { genericCenter } from '@/lib/cc/workspace/generic';
import { ceoView } from '@/lib/cc/ceo';
import { WorkspaceHome } from '@/components/cc/workspace/WorkspaceHome';

export const dynamic = 'force-dynamic';

/** Every business workspace: brief, CEO numbers, scorecard, every old tab as a module card, decisions. Old ?tab= links open the module. */
export default async function Workspace({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const b = BIZ.find((x) => x.id === id);
  if (!b) notFound();
  const p = await sessionPrincipal();
  if (!p || p.kind !== 'user') redirect('/login');
  const allowed = allowedBusinesses(p);
  if (allowed && !allowed.includes(id)) redirect('/dashboard');
  const owner = isFull(p);
  const d = id === 'kidscare' ? await kidscareCenter(p) : await genericCenter(p, id);
  if (tab) {
    if (tab === 'outreach' && id === 'lrf') redirect('/workspace/lrf/outreach');
    const m = d.depts.flatMap((x) => x.modules).find((x) => x.tab === tab);
    redirect(`/workspace/${id}/m/${m?.id ?? (id === 'kidscare' ? 'overview' : 'briefing')}`);
  }
  let money = null;
  if (owner) {
    const r = id === 'kidscare' ? (await ceoView(p).catch(() => null))?.rows.find((x) => x.id === id) : 'money' in d ? (d.money as Awaited<ReturnType<typeof ceoView>>['rows'][number] | null) : null;
    if (r) money = { revenue: r.revenue, expense: r.expense, profit: r.profit, cash: r.cash, loanOut: r.loanOut, hours: r.hours };
  }
  return <WorkspaceHome d={{ ...d, money }} owner={owner} />;
}
