import { notFound, redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { canReadDoc } from '@/lib/access';
import { OUTREACH_BIZ } from '@/lib/outreach/core';
import { OutreachApp } from '@/components/outreach/OutreachApp';

export const metadata = { title: 'Outreach HQ · Local Revenue Flow' };
export const dynamic = 'force-dynamic';

/** The Outreach CRM inside the Command Center shell, with the HQ overview on top. LRF only. */
export default async function OutreachHQ({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== OUTREACH_BIZ) notFound();
  const p = await sessionPrincipal();
  if (!p) redirect('/login?next=/workspace/lrf/outreach');
  if (!canReadDoc(p, 'outreach_prospects', OUTREACH_BIZ)) redirect('/dashboard');
  return <OutreachApp cc />;
}
