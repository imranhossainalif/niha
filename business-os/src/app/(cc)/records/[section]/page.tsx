import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { sessionPrincipal } from '@/lib/session';
import { isFull } from '@/lib/access';
import { LegacyFrame, RECORDS } from '@/components/cc/LegacyFrame';

export const dynamic = 'force-dynamic';

export default async function Records({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { section } = await params;
  const { tab } = await searchParams;
  const r = RECORDS.find((x) => x.id === section);
  if (!r) notFound();
  const p = await sessionPrincipal();
  if (!p || !isFull(p)) redirect('/dashboard');
  const cur = r.tabs?.find((t) => t[0] === tab)?.[0] ?? r.tabs?.[0][0];
  return (
    <>
      <div className="cc-head"><div><h1>{r.label}</h1><p><span className="cc-live-dot" />{r.sub}</p></div></div>
      {r.tabs && (
        <div className="cc-tabs" style={{ overflowX: 'auto', flexWrap: 'nowrap', maxWidth: '100%' }}>
          {r.tabs.map(([t, l]) => <Link key={t} href={`/records/${r.id}?tab=${t}`} className={t === cur ? 'on' : ''} prefetch={false}>{l}</Link>)}
        </div>
      )}
      <LegacyFrame route={cur ? `${r.id}/${cur}` : r.id} title={r.label} />
    </>
  );
}
