import { notFound, redirect } from 'next/navigation';
import { BIZ } from '@/lib/business';
import { sessionPrincipal } from '@/lib/session';
import { allowedBusinesses } from '@/lib/access';
import { kidscareCenter } from '@/lib/cc/workspace/kidscare';
import { genericCenter } from '@/lib/cc/workspace/generic';
import { ModuleView } from '@/components/cc/workspace/ModuleView';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string; module: string }> }) {
  const { id, module } = await params;
  return { title: module.charAt(0).toUpperCase() + module.slice(1) + ' · ' + (BIZ.find((b) => b.id === id)?.name ?? id) };
}

export default async function ModulePage({ params }: { params: Promise<{ id: string; module: string }> }) {
  const { id, module } = await params;
  if (!BIZ.some((b) => b.id === id)) notFound();
  const p = await sessionPrincipal();
  if (!p || p.kind !== 'user') redirect('/login');
  const allowed = allowedBusinesses(p);
  if (allowed && !allowed.includes(id)) redirect('/dashboard');
  const d = id === 'kidscare' ? await kidscareCenter(p) : await genericCenter(p, id);
  const m = d.depts.flatMap((x) => x.modules).find((x) => x.id === module);
  if (!m) notFound();
  return <ModuleView d={d} m={m} />;
}
