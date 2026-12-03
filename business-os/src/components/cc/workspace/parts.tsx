// Shared bits of the business workspace (server-safe).
import { LayoutGrid, Package, PhoneCall, TrendingUp, Target, MessageCircle, ShoppingBag, Filter, Megaphone, Share2, PenLine, Binoculars, Scale, Wallet, Calculator, Receipt, CalendarCheck, Users, ListChecks, CalendarDays, Bot, Settings, type LucideIcon } from 'lucide-react';
import type { Tone, Module } from '@/lib/cc/workspace/kidscare';

export const ICONS: Record<string, LucideIcon> = { LayoutGrid, Package, PhoneCall, TrendingUp, Target, MessageCircle, ShoppingBag, Filter, Megaphone, Share2, PenLine, Binoculars, Scale, Wallet, Calculator, Receipt, CalendarCheck, Users, ListChecks, CalendarDays, Bot, Settings };
export const ModIcon = ({ name, size = 19 }: { name: string; size?: number }) => { const I = ICONS[name] ?? LayoutGrid; return <I size={size} strokeWidth={1.9} />; };

export const TONE_NAME: Record<Tone, string> = { live: 'Live', stale: 'Data purono', needs: 'Tomar kaj', off: 'Connect baki', error: 'Error', manual: 'Manual' };
export const Status = ({ m }: { m: Pick<Module, 'status' | 'status_label'> }) => <span className={'ws-st ' + m.status} title={TONE_NAME[m.status]}>{m.status_label}</span>;

export const when = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00+06:00' : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: iso.length === 10 ? undefined : '2-digit', minute: iso.length === 10 ? undefined : '2-digit', timeZone: 'Asia/Dhaka' });
};

/** Simple bar chart (inline, no library). Negative values are drawn red from the bottom. */
export function Bars({ labels, values, unit = '' }: { labels: string[]; values: number[]; unit?: string }) {
  const max = Math.max(1, ...values.map((v) => Math.abs(v)));
  const fmt = (v: number) => (unit === '৳' ? '৳' + Math.round(v).toLocaleString('en-IN') : unit + v.toLocaleString('en-IN'));
  const step = Math.ceil(labels.length / 10);
  return (
    <div>
      <div className="ws-bars">
        {values.map((v, i) => <div key={i} className="ws-bar"><span>{labels[i]}: {fmt(v)}</span><i className={v < 0 ? 'neg' : ''} style={{ height: `${(Math.abs(v) / max) * 100}%` }} /></div>)}
      </div>
      <div className="ws-bar-x">{labels.map((l, i) => <span key={i}>{i % step === 0 ? l : ''}</span>)}</div>
    </div>
  );
}
