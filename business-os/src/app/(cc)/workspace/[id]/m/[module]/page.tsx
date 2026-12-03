import { notFound, redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { allowedBusinesses } from '@/lib/access';
import { kidscareCenter } from '@/lib/cc/workspace/kidscare';
import { ModuleView } from '@/components/cc/workspace/ModuleView';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  return { title: module.charAt(0).toUpperCase() + module.slice(1) + ' · Kids Care BD' };
}

export default async function ModulePage({ params }: { params: Promise<{ id: string; module: string }> }) {
  const { id, module } = await params;
  const p = await sessionPrincipal();
  if (!p || p.kind !== 'user') redirect('/login');
  const allowed = allowedBusinesses(p);
  if (allowed && !allowed.includes(id)) redirect('/dashboard');
  if (id !== 'kidscare') redirect(`/workspace/${id}`);
  const d = await kidscareCenter(p);
  const m = d.depts.flatMap((x) => x.modules).find((x) => x.id === module);
  if (!m) notFound();
  return <ModuleView d={d} m={m} />;
}
