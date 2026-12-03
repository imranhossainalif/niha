import { redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { isFull, allowedBusinesses } from '@/lib/access';
import { OverviewClient } from '@/components/cc/overview/OverviewClient';

export const metadata = { title: 'Command Center' };
export const dynamic = 'force-dynamic';

export default async function Overview() {
  const p = await sessionPrincipal();
  if (!p) redirect('/login');
  if (!isFull(p)) redirect('/workspace/' + (allowedBusinesses(p)?.[0] ?? 'kidscare')); // staff: their own business (the overview reads every business)
  return <OverviewClient />;
}
