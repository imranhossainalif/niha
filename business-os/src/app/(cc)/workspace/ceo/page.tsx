import { redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { isFull } from '@/lib/access';
import { CeoClient } from '@/components/cc/pages/CeoClient';

export const metadata = { title: 'CEO view' };
export const dynamic = 'force-dynamic';

export default async function Ceo() {
  const p = await sessionPrincipal();
  if (!p || !isFull(p)) redirect('/dashboard');
  return <CeoClient />;
}
