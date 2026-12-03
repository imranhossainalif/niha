import { redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { isFull } from '@/lib/access';
import { auditHistory } from '@/lib/cc/audit';
import { AuditClient } from '@/components/cc/pages/AuditClient';

export const metadata = { title: 'Audit Log' };
export const dynamic = 'force-dynamic';

export default async function P() {
  const p = await sessionPrincipal();
  if (!p || !isFull(p)) redirect('/dashboard');
  return <AuditClient rows={await auditHistory(p, 400)} />;
}
