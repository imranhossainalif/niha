import { redirect } from 'next/navigation';
import { BarChart3, TrendingUp, Clock, ShieldCheck } from 'lucide-react';
import { PageHead, Card, Stat, LineChart } from '@/components/cc/ui';
import { sessionPrincipal } from '@/lib/session';
import { isFull } from '@/lib/access';
import { analytics } from '@/lib/cc/analytics';

export const metadata = { title: 'Analytics' };
export const dynamic = 'force-dynamic';

const PNAME: Record<string, string> = { anthropic: 'Claude', openai: 'ChatGPT', deepseek: 'DeepSeek', gemini: 'Gemini', xai: 'Grok', openrouter: 'OpenRouter' };
const k = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n));

function Bars({ rows, color }: { rows: { label: string; v: number; ok?: number; note?: string }[]; color: string }) {
  const top = Math.max(1, ...rows.map((r) => r.v));
  if (!rows.length) return <div className="cc-empty">Shesh 30 din e kichu nai.</div>;
  return (
    <div style={{ display: 'grid', gap: 9 }}>
      {rows.map((r) => (
        <div key={r.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 38%) 1fr auto', gap: 10, alignItems: 'center', fontSize: 13 }}>
          <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.label}>{r.label}</span>
          <span style={{ height: 10, background: 'var(--cc-soft)', borderRadius: 9, overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', width: (r.v / top) * 100 + '%', background: color, borderRadius: 9 }} /></span>
          <b style={{ minWidth: 70, textAlign: 'right' }}>{r.note ?? r.v}{r.ok !== undefined && <span className="cc-muted" style={{ fontWeight: 500 }}> · {r.ok} ok</span>}</b>
        </div>
      ))}
    </div>
  );
}

export default async function P() {
  const p = await sessionPrincipal();
  if (!p || !isFull(p)) redirect('/dashboard');
  const a = await analytics(p);
  const s = a.stats;
  return (
    <>
      <PageHead title="Analytics" sub="Bot, Team task ar automation koto kaj korlo, koto bhalo korlo. Shesh 30 din." demo={false} live />
      <div className="cc-g4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <Stat icon={BarChart3} label="Kaj shesh (30d)" value={String(s.done30)} tone="green" />
        <Stat icon={TrendingUp} label="Success rate" value={s.rate === null ? '—' : s.rate + '%'} tone="blue" />
        <Stat icon={Clock} label="Bot task er median shomoy" value={s.medianMin === null ? '—' : s.medianMin + ' min'} tone="violet" />
        <Stat icon={ShieldCheck} label="Tomar uttor/OK lagbe" value={String(s.waiting)} tone="amber" />
      </div>
      <Card title="Protisoptaher kaj" right={<span className="cc-muted" style={{ fontSize: 13 }}><b style={{ color: '#3fae5c' }}>●</b> shesh · <b style={{ color: '#d8434a' }}>●</b> failed · 8 soptaho</span>}>
        <LineChart labels={a.weekly.labels} series={[{ data: a.weekly.done, color: '#3fae5c' }, { data: a.weekly.failed, color: '#d8434a', width: 2 }]} max={Math.max(4, Math.ceil(Math.max(...a.weekly.done, ...a.weekly.failed) / 4) * 4)} />
      </Card>
      <div className="cc-g2">
        <Card title="Kon bot koto task pelo" right={<span className="cc-muted" style={{ fontSize: 13 }}>{s.tasks30} bot task · {s.flows30} team task</span>}><Bars rows={a.byBot} color="#3266d6" /></Card>
        <Card title="Automation runs" right={<span className="cc-muted" style={{ fontSize: 13 }}>{s.jobs30} run</span>}><Bars rows={a.byJob} color="#8b6ef0" /></Card>
      </div>
      <Card title={'AI model use · ' + a.month}>
        <Bars rows={a.providers.map((x) => ({ label: PNAME[x.provider] ?? x.provider, v: x.tokens, note: k(x.tokens) + ' token · ' + x.calls + ' call' + (x.usd !== null ? ' · ~$' + x.usd.toFixed(2) : '') }))} color="#22a55a" />
        <div className="cc-row-s" style={{ marginTop: 12, fontSize: 12 }}>FACT: token ar call count EasyFounder er nijer call theke (Universal Chat, Team task, assistant). HYPOTHESIS: $ shudhu Claude er, Anthropic er list price diye hishab. Bot server er model khoroch oder provider dashboard e.</div>
      </Card>
    </>
  );
}
