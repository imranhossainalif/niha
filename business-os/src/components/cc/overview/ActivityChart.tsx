'use client';
import { useState } from 'react';

export type Series = { key: string; label: string; color: string; data: number[] };

/** Smooth multi-line chart with hover read-out and series toggles. */
export function ActivityChart({ labels, series }: { labels: string[]; series: Series[] }) {
  const [off, setOff] = useState<string[]>([]);
  const [hi, setHi] = useState<number | null>(null);
  const shown = series.filter((s) => !off.includes(s.key));
  const W = 760, H = 230, pl = 36, pr = 12, pt = 12, pb = 28;
  const n = labels.length;
  const peak = Math.max(1, ...shown.flatMap((s) => s.data));
  const step = peak <= 5 ? 1 : peak <= 20 ? 5 : peak <= 100 ? 20 : Math.ceil(peak / 5 / 50) * 50;
  const top = Math.ceil(peak / step) * step;
  const x = (i: number) => pl + (n === 1 ? 0 : (i / (n - 1)) * (W - pl - pr));
  const y = (v: number) => pt + (1 - v / top) * (H - pt - pb);
  const path = (d: number[]) => d.map((v, i) => {
    if (i === 0) return `M${x(0)},${y(v)}`;
    const cx = (x(i - 1) + x(i)) / 2;
    return `C${cx},${y(d[i - 1])} ${cx},${y(v)} ${x(i)},${y(v)}`;
  }).join(' ');
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  const every = Math.max(1, Math.ceil(n / 8));
  const empty = shown.every((s) => s.data.every((v) => v === 0));
  return (
    <div>
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Activity chart"
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            setHi(Math.max(0, Math.min(n - 1, Math.round(((px - pl) / (W - pl - pr)) * (n - 1)))));
          }}
          onMouseLeave={() => setHi(null)}>
          <defs>
            {shown.map((s) => <linearGradient key={s.key} id={'ag-' + s.key} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".18" /><stop offset="1" stopColor={s.color} stopOpacity="0" /></linearGradient>)}
          </defs>
          {ticks.map((t) => <g key={t}><line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="var(--cc-line)" strokeDasharray="3 4" /><text x={pl - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="var(--cc-muted)">{t}</text></g>)}
          {labels.map((l, i) => (i % every === 0 || i === n - 1) && <text key={i} x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" fill="var(--cc-muted)">{l}</text>)}
          {shown.map((s) => <path key={s.key + 'a'} d={`${path(s.data)} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#ag-${s.key})`} />)}
          {shown.map((s) => <path key={s.key} d={path(s.data)} fill="none" stroke={s.color} strokeWidth="2.6" strokeLinecap="round" style={{ transition: 'd .5s ease' }} />)}
          {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={pt} y2={H - pb} stroke="var(--cc-muted)" strokeDasharray="3 3" />}
          {hi !== null && shown.map((s) => <circle key={s.key} cx={x(hi)} cy={y(s.data[hi])} r="4.5" fill="var(--cc-panel)" stroke={s.color} strokeWidth="2.5" />)}
        </svg>
        {empty && <div className="cc-muted" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 13, pointerEvents: 'none' }}>No activity in this period yet</div>}
        {hi !== null && (
          <div style={{ position: 'absolute', top: 6, left: `${(x(hi) / W) * 100}%`, transform: `translateX(${hi > n / 2 ? '-105%' : '5%'})`, background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)', borderRadius: 10, padding: '8px 10px', fontSize: 12, pointerEvents: 'none', minWidth: 150 }}>
            <b>{labels[hi]}</b>
            {shown.map((s) => <div key={s.key} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span style={{ width: 8, height: 8, borderRadius: 9, background: s.color }} />{s.label}<b style={{ marginLeft: 'auto' }}>{s.data[hi]}</b></div>)}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        {series.map((s) => {
          const on = !off.includes(s.key);
          const total = s.data.reduce((a, b) => a + b, 0);
          return (
            <button key={s.key} onClick={() => setOff((o) => (on ? [...o, s.key] : o.filter((k) => k !== s.key)))}
              style={{ display: 'inline-flex', gap: 6, alignItems: 'center', border: '1px solid var(--cc-line)', borderRadius: 99, padding: '4px 10px', background: on ? 'var(--cc-panel)' : 'transparent', opacity: on ? 1 : 0.45, cursor: 'pointer', font: 'inherit', fontSize: 12.5, color: 'inherit' }}>
              <span style={{ width: 9, height: 9, borderRadius: 9, background: s.color }} />{s.label}<b>{total}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
