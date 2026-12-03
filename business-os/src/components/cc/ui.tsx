// Command Center building blocks (server-safe: no hooks). Charts are inline SVG, sized by viewBox.
import type { LucideIcon } from 'lucide-react';
import { MODELS, type ModelId } from './sample';

export function PageHead({ title, sub, demo = true, live, children }: { title: string; sub: string; demo?: boolean; live?: boolean; children?: React.ReactNode }) {
  return (
    <div className="cc-head">
      <div>
        <h1>{title}</h1>
        <p>
          {live && <span className="cc-live-dot" />}
          {sub}
          {demo && <span className="cc-demo" title="Ei page er number gulo ekhono sample. Ekta ekta kore real data jure dewa hobe.">SAMPLE DATA</span>}
        </p>
      </div>
      {children && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{children}</div>}
    </div>
  );
}

export function Card({ title, right, children, className = '', style }: { title?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <section className={'cc-card ' + className} style={style}>
      {(title || right) && (
        <div className="cc-card-head">
          {typeof title === 'string' ? <h2>{title}</h2> : title}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'grey';
export function Stat({ icon: Icon, label, value, tone = 'grey', spark }: { icon: LucideIcon; label: string; value: string; tone?: Tone; spark?: number[] }) {
  return (
    <div className="cc-card cc-stat">
      <div className={'cc-stat-ic t-' + tone}><Icon strokeWidth={1.8} /></div>
      <div>
        <div className="cc-stat-l">{label}</div>
        <div className="cc-stat-v">{value}</div>
      </div>
      {spark && <Spark data={spark} tone={tone} />}
    </div>
  );
}

export function Badge({ tone = 'grey', dot, children }: { tone?: Tone; dot?: boolean; children: React.ReactNode }) {
  return <span className={'cc-b t-' + tone}>{dot && <span className="d" />}{children}</span>;
}

export const STATUS_TONE: Record<string, Tone> = {
  Working: 'green', Active: 'green', Completed: 'green', Running: 'green', Approved: 'green', Success: 'green', Connected: 'green',
  Review: 'amber', 'In Review': 'violet', Waiting: 'grey', Queued: 'grey', Idle: 'grey', Paused: 'grey', Draft: 'grey',
  'In Progress': 'blue', Failed: 'red', Rejected: 'red', Error: 'red',
  High: 'red', Medium: 'amber', Low: 'green',
};
export const SBadge = ({ s, dot }: { s: string; dot?: boolean }) => <Badge tone={STATUS_TONE[s] ?? 'grey'} dot={dot}>{s}</Badge>;

export function Prog({ v, soft }: { v: number; soft?: boolean }) {
  return <div className={'cc-prog' + (soft ? ' soft' : '')}><i style={{ width: Math.max(0, Math.min(100, v)) + '%' }} /></div>;
}

export function ModelIcon({ id, size = 22 }: { id: ModelId; size?: number }) {
  const m = MODELS[id];
  return <span className="cc-mi" style={{ background: m.color, width: size, height: size, fontSize: size * 0.48 }} aria-hidden>{m.short}</span>;
}
export function ModelChip({ id }: { id: ModelId }) {
  return <span className="cc-model"><ModelIcon id={id} />{MODELS[id].name}</span>;
}

/** Tiny bar sparkline. */
export function Spark({ data, tone = 'green' }: { data: number[]; tone?: Tone }) {
  const max = Math.max(...data, 1);
  const w = data.length * 6;
  const col = tone === 'green' || tone === 'grey' ? '#3fae5c' : `var(--cc-${tone === 'violet' ? 'violet' : tone})`;
  return (
    <svg className="cc-spark" width={w} height="34" viewBox={`0 0 ${w} 34`} aria-hidden>
      {data.map((v, i) => <rect key={i} x={i * 6} y={34 - (v / max) * 32} width="3.2" height={(v / max) * 32} rx="1.5" fill={col} opacity={i > data.length * 0.55 ? 1 : 0.35} />)}
    </svg>
  );
}

/** Donut with segments in order. */
export function Donut({ parts, size = 150, stroke = 18, center }: { parts: { v: number; color: string }[]; size?: number; stroke?: number; center?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, total = parts.reduce((a, p) => a + p.v, 0) || 1;
  let off = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--cc-soft)" strokeWidth={stroke} />
        {parts.map((p, i) => {
          const len = (p.v / total) * c;
          const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-off} strokeLinecap="butt" />;
          off += len;
          return el;
        })}
      </svg>
      {center && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{center}</div>}
    </div>
  );
}

/** Smooth multi-line chart. */
export function LineChart({ series, labels, height = 200, max }: { series: { data: number[]; color: string; width?: number }[]; labels: string[]; height?: number; max?: number }) {
  const W = 760, H = height, pl = 34, pb = 26, pt = 10;
  const top = max ?? Math.ceil(Math.max(...series.flatMap((s) => s.data), 1) / 40) * 40;
  const x = (i: number, n: number) => pl + (i / (n - 1)) * (W - pl - 10);
  const y = (v: number) => pt + (1 - v / top) * (H - pt - pb);
  const path = (d: number[]) => d.map((v, i) => {
    const px = x(i, d.length), py = y(v);
    if (i === 0) return `M${px},${py}`;
    const ppx = x(i - 1, d.length), ppy = y(d[i - 1]), cx = (ppx + px) / 2;
    return `C${cx},${ppy} ${cx},${py} ${px},${py}`;
  }).join(' ');
  const ticks = [0, 1, 2, 3, 4].map((k) => (top / 4) * k);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Activity chart">
      {ticks.map((t) => <g key={t}><line x1={pl} x2={W - 10} y1={y(t)} y2={y(t)} stroke="var(--cc-line)" strokeDasharray="3 4" /><text x={pl - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="var(--cc-muted)">{Math.round(t)}</text></g>)}
      {labels.map((l, i) => <text key={l + i} x={x(i, labels.length)} y={H - 6} fontSize="11" textAnchor="middle" fill="var(--cc-muted)">{l}</text>)}
      {series.map((s, i) => <path key={i} d={path(s.data)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2.5} strokeLinecap="round" />)}
    </svg>
  );
}

/** Vertical bars with labels under them. */
export function BarChart({ data, height = 180, color = '#bfe3b7' }: { data: { label: string; v: number }[]; height?: number; color?: string }) {
  const W = 520, H = height, pl = 26, pb = 24, pt = 8;
  const top = Math.ceil(Math.max(...data.map((d) => d.v), 1) / 2) * 2;
  const bw = (W - pl) / data.length;
  const y = (v: number) => pt + (1 - v / top) * (H - pt - pb);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Bar chart">
      {[0, 0.25, 0.5, 0.75, 1].map((k) => <g key={k}><line x1={pl} x2={W} y1={y(top * k)} y2={y(top * k)} stroke="var(--cc-line)" strokeDasharray="3 4" /><text x={pl - 6} y={y(top * k) + 4} fontSize="11" textAnchor="end" fill="var(--cc-muted)">{Math.round(top * k)}</text></g>)}
      {data.map((d, i) => (
        <g key={d.label}>
          <rect x={pl + i * bw + bw * 0.2} y={y(d.v)} width={bw * 0.6} height={H - pb - y(d.v)} rx="4" fill={color} />
          <text x={pl + i * bw + bw / 2} y={H - 6} fontSize="11.5" textAnchor="middle" fill="var(--cc-fg)">{d.label}</text>
        </g>
      ))}
    </svg>
  );
}

/** Half-circle gauge. */
export function Gauge({ v, label, text, color }: { v: number; label: string; text: string; color: string }) {
  const r = 46, c = Math.PI * r;
  return (
    <div style={{ textAlign: 'center' }}>
      <svg width="120" height="70" viewBox="0 0 120 70" aria-hidden>
        <path d="M14 62 A46 46 0 0 1 106 62" fill="none" stroke="var(--cc-soft)" strokeWidth="9" strokeLinecap="round" />
        <path d="M14 62 A46 46 0 0 1 106 62" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} />
      </svg>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: -26 }}>{text}</div>
      <div className="cc-muted" style={{ fontSize: 13 }}>{label}</div>
    </div>
  );
}

export function Toggle({ on, green }: { on?: boolean; green?: boolean }) {
  return <span className={'cc-toggle' + (on ? ' on' : '') + (green ? ' green' : '')} role="switch" aria-checked={!!on} />;
}

export function Check() { return <span className="cc-check" aria-hidden />; }
