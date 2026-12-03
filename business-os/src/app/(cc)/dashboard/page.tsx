import { redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { isFull } from '@/lib/access';
import { OverviewClient } from '@/components/cc/overview/OverviewClient';

export const metadata = { title: 'Command Center' };
export const dynamic = 'force-dynamic';

export default async function Overview() {
  const p = await sessionPrincipal();
  if (!p || !isFull(p)) redirect('/home'); // staff keep the classic home; the overview reads every business
  return <OverviewClient />;
}
