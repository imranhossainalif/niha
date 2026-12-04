'use client';
// Overview → Connections (radial). An isometric, layered EasyFounder chip sits in the middle; connections are grouped
// into clusters on a ring (AI models, bots & automation, customer channels, business data). Each connection is reached
// by a bundle of three glass-fibre tubes; live ones carry light pulses (in or out), warnings pulse slowly in amber,
// errors blink red, unconnected ones are grey and still. Hover a node to focus its tubes and read the details.
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Overview } from '@/lib/cc/overview';
import { iconUrl, avatarOf } from '../bots/avatars';
import './connmap.css';

type Conn = Overview['connections'][number];
export const STATUS: Record<Conn['status'], { c: string; label: string }> = {
  ok: { c: '#22a55a', label: 'Live' }, warn: { c: '#d98a14', label: 'Online, key lagbe' }, bad: { c: '#d8434a', label: 'Error' }, off: { c: '#b3b7af', label: 'Connect hoy nai' },
};
export const BRAND: Record<string, { c: string; t: string }> = {
  anthropic: { c: '#d97757', t: 'Cl' }, openai: { c: '#10a37f', t: 'GPT' }, deepseek: { c: '#4d6bfe', t: 'DS' }, gemini: { c: '#5b7cf6', t: 'Ge' },
  xai: { c: '#2b2c2a', t: 'X' }, openrouter: { c: '#6467f2', t: 'OR' }, meta: { c: '#0866FF', t: 'Mu' }, bots: { c: '#8b6ef0', t: 'Bot' }, n8n: { c: '#ea4b71', t: 'n8n' },
  meta_page: { c: '#0866ff', t: 'M' }, social: { c: '#e1306c', t: 'So' }, nuport: { c: '#f08c2e', t: 'Nu' }, sheets: { c: '#0f9d58', t: 'Sh' }, worker: { c: '#5b5f5a', t: 'W' },
};
const HREF: Record<string, string> = { bots: '/agents', n8n: '/automations', worker: '/automations', social: '/social/kidscare', meta_page: '/integrations', nuport: '/workspace/kidscare/m/orders', sheets: '/integrations' };
// angles in degrees, SVG style (0 = right, 90 = down)
const CLUSTERS = [
  { id: 'models', label: 'AI MODELS', ids: ['anthropic', 'openai', 'deepseek', 'gemini', 'xai', 'openrouter', 'meta'], a0: 122, a1: 238, c1: '#3266d6', c2: '#8b6ef0', out: true },
  { id: 'bots', label: 'BOTS & AUTOMATION', ids: ['bots', 'n8n', 'worker'], a0: 252, a1: 318, c1: '#8b6ef0', c2: '#22a55a', out: true },
  { id: 'channels', label: 'CUSTOMER CHANNELS', ids: ['meta_page', 'social'], a0: 340, a1: 380, c1: '#e1306c', c2: '#d98a14', out: false },
  { id: 'data', label: 'BUSINESS DATA', ids: ['nuport', 'sheets'], a0: 60, a1: 112, c1: '#22a55a', c2: '#0e9f9a', out: false },
] as const;
type Cluster = (typeof CLUSTERS)[number];
export const hrefFor = (c: Conn) => HREF[c.id] ?? (c.kind === 'model' ? '/keys' : '/integrations');

const W = 1000, H = 616, CX = 500, CY = 306, NRX = 378, NRY = 242;
const rad = (d: number) => (d * Math.PI) / 180;
const onEllipse = (rx: number, ry: number, a: number) => ({ x: CX + rx * Math.cos(rad(a)), y: CY + ry * Math.sin(rad(a)) });
const f = (n: number) => n.toFixed(1);

/** Isometric slab: top face + two visible sides. */
function Slab({ y, w, h, t, top, left, right, edge }: { y: number; w: number; h: number; t: number; top: string; left: string; right: string; edge: string }) {
  const T = `${CX},${y - h} ${CX + w},${y} ${CX},${y + h} ${CX - w},${y}`;
  const L = `${CX - w},${y} ${CX},${y + h} ${CX},${y + h + t} ${CX - w},${y + t}`;
  const R = `${CX + w},${y} ${CX},${y + h} ${CX},${y + h + t} ${CX + w},${y + t}`;
  return <g><polygon points={L} fill={left} /><polygon points={R} fill={right} /><polygon points={T} fill={top} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" /></g>;
}

type Placed = { c: Conn; cl: Cluster; a: number; x: number; y: number };

export function ConnectionMap({ connections, bots, brain, icons }: { connections: Conn[]; bots: Overview['bots']; brain: string; icons: Record<string, string> }) {
  const [hover, setHover] = useState<string | null>(null);
  const router = useRouter();
  const live = connections.filter((c) => c.status === 'ok').length;

  const layout = useMemo(() => {
    const placed: Placed[] = [];
    const known = (id: string) => CLUSTERS.some((k) => (k.ids as readonly string[]).includes(id));
    for (const cl of CLUSTERS) {
      const mine = connections.filter((c) => (cl.ids as readonly string[]).includes(c.id) || (cl.id === 'data' && !known(c.id)));
      mine.forEach((c, i) => {
        const a = mine.length === 1 ? (cl.a0 + cl.a1) / 2 : cl.a0 + ((i + 0.5) * (cl.a1 - cl.a0)) / mine.length;
        const p = onEllipse(NRX, NRY, a);
        placed.push({ c, cl, a, x: p.x, y: p.y });
      });
    }
    return placed;
  }, [connections]);

  const fibres = (n: Placed) => {
    const dx = n.x - CX, dy = n.y - CY, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, px = -uy, py = ux;
    const port = { x: CX + 112 * Math.cos(rad(n.a)), y: CY + 12 + 64 * Math.sin(rad(n.a)) };
    const end = { x: n.x - ux * 32, y: n.y - uy * 32 };
    const dist = Math.hypot(end.x - port.x, end.y - port.y);
    return [-1, 0, 1].map((k) => {
      const s0 = k * 6, s1 = k * 13, s2 = -k * 9, s3 = k * 3.5;
      const P0 = { x: port.x + px * s0, y: port.y + py * s0 }, P3 = { x: end.x + px * s3, y: end.y + py * s3 };
      const P1 = { x: P0.x + ux * dist * 0.38 + px * s1, y: P0.y + uy * dist * 0.38 + py * s1 };
      const P2 = { x: P3.x - ux * dist * 0.42 + px * s2, y: P3.y - uy * dist * 0.42 + py * s2 };
      return `M${f(P0.x)},${f(P0.y)} C${f(P1.x)},${f(P1.y)} ${f(P2.x)},${f(P2.y)} ${f(P3.x)},${f(P3.y)}`;
    });
  };

  const hov = layout.find((n) => n.c.id === hover);

  return (
    <div className={'cx' + (hover ? ' dim' : '')}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="EasyFounder connection map">
        <defs>
          <radialGradient id="cx-bg" cx="50%" cy="52%" r="62%"><stop offset="0" stopColor="#ffffff" /><stop offset=".7" stopColor="#f6f8f4" /><stop offset="1" stopColor="#edf0ea" /></radialGradient>
          <radialGradient id="cx-hubglow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#22a55a" stopOpacity=".38" /><stop offset=".55" stopColor="#3266d6" stopOpacity=".12" /><stop offset="1" stopColor="#8b6ef0" stopOpacity="0" /></radialGradient>
          <linearGradient id="cx-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".34" /><stop offset=".5" stopColor="#ffffff" stopOpacity=".08" /><stop offset="1" stopColor="#ffffff" stopOpacity=".18" /></linearGradient>
          <linearGradient id="cx-mid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f3430" /><stop offset="1" stopColor="#1a1c19" /></linearGradient>
          <filter id="cx-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" /></filter>
          <filter id="cx-shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#141612" floodOpacity=".14" /></filter>
          {layout.map((n) => {
            const st = n.c.status;
            const a = st === 'off' ? '#cfd2cb' : st === 'bad' ? '#d8434a' : n.cl.c1, b = st === 'off' ? '#c3c6bf' : st === 'bad' ? '#f08a8f' : n.cl.c2;
            return <linearGradient key={n.c.id} id={'cx-g-' + n.c.id} gradientUnits="userSpaceOnUse" x1={CX} y1={CY} x2={f(n.x)} y2={f(n.y)}><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>;
          })}
        </defs>

        {/* stage */}
        <rect x="0" y="0" width={W} height={H} fill="url(#cx-bg)" />

        {/* fibre tubes */}
        {layout.map((n, ni) => {
          const st = n.c.status, g = `url(#cx-g-${n.c.id})`, hl = hover === n.c.id ? ' hl' : '';
          return (
            <g key={n.c.id} className={'cx-fade' + hl}>
              {fibres(n).map((d, k) => {
                const dur = st === 'warn' ? 5.2 : 2.4 + ((ni * 3 + k) % 5) * 0.35;
                const delay = -(((ni * 7 + k * 3) % 10) / 10) * dur;
                const vars = { ['--d' as string]: dur + 's', ['--dl' as string]: delay + 's' };
                return (
                  <g key={k}>
                    <path d={d} className="cx-tube" stroke={g} strokeWidth={hover === n.c.id ? 13 : 10} opacity={st === 'off' ? 0.06 : 0.07} />
                    <path d={d} className="cx-tube" stroke={g} strokeWidth={hover === n.c.id ? 6 : 4.6} opacity={st === 'off' ? 0.18 : 0.24} />
                    <path d={d} className={'cx-tube' + (st === 'bad' ? ' cx-bad' : '')} stroke={g} strokeWidth={1.6} opacity={st === 'off' ? 0.55 : 0.85} strokeDasharray={st === 'off' ? '2 4' : undefined} />
                    <path d={d} className="cx-tube" stroke="#ffffff" strokeWidth={0.7} opacity={st === 'off' ? 0.4 : 0.75} transform="translate(-0.8 -0.8)" />
                    {st !== 'off' && (
                      <>
                        <path d={d} pathLength={100} className={'cx-pulse ' + (n.cl.out ? 'cx-out' : 'cx-in')} stroke={st === 'ok' ? n.cl.c2 : STATUS[st].c} strokeWidth={5.5} filter="url(#cx-blur)" opacity={1} style={vars} />
                        <path d={d} pathLength={100} className={'cx-head ' + (n.cl.out ? 'cx-out' : 'cx-in')} strokeWidth={2.4} style={vars} />
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* hub: layered isometric chip */}
        <ellipse className="cx-glow" cx={CX} cy={CY + 40} rx={190} ry={86} fill="url(#cx-hubglow)" />
        <ellipse cx={CX} cy={CY + 62} rx={120} ry={30} fill="#141612" opacity=".12" filter="url(#cx-blur)" />
        <Slab y={CY + 36} w={132} h={76} t={14} top="#272a26" left="#171916" right="#0f100e" edge="rgba(34,165,90,.55)" />
        <Slab y={CY + 16} w={118} h={68} t={10} top="url(#cx-mid)" left="#1c1e1b" right="#121311" edge="rgba(95,211,138,.6)" />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => {
          const d = `M${CX + sx * 18},${CY + 16 + sy * 10} L${CX + sx * 62},${CY + 16 + sy * 36} L${CX + sx * 96},${CY + 16 + sy * 14}`;
          return (
            <g key={i}>
              <path d={d} fill="none" stroke="#5fd38a" strokeWidth=".6" opacity=".35" />
              <path className="cx-trace" d={d} stroke="#5fd38a" strokeWidth="1.4" opacity=".9" style={{ animationDelay: `${-i * 0.7}s` }} />
              <circle cx={CX + sx * 96} cy={CY + 16 + sy * 14} r="2.2" fill="#5fd38a" />
            </g>
          );
        })}
        <g className="cx-float">
          <Slab y={CY - 14} w={100} h={58} t={8} top="url(#cx-mid)" left="#2a2d29" right="#20221f" edge="rgba(255,255,255,.55)" />
          <polygon points={`${CX},${CY - 72} ${CX + 100},${CY - 14} ${CX},${CY + 44} ${CX - 100},${CY - 14}`} fill="url(#cx-glass)" />
          <polygon points={`${CX},${CY - 60} ${CX + 80},${CY - 14} ${CX},${CY + 32} ${CX - 80},${CY - 14}`} fill="none" stroke="rgba(95,211,138,.35)" strokeDasharray="2 4" />
          <text x={CX} y={CY - 18} textAnchor="middle" fontSize="19" fontWeight="800" fill="#ffffff" letterSpacing="-.3">EasyFounder</text>
          <text x={CX} y={CY + 2} textAnchor="middle" fontSize="11" fontWeight="700" fill="#5fd38a" letterSpacing="1.5">{live}/{connections.length} LIVE</text>
        </g>

        {/* nodes */}
        {layout.map((n) => {
          const st = STATUS[n.c.status], br = BRAND[n.c.id] ?? { c: '#6b6f68', t: n.c.name.slice(0, 2) };
          const off = n.c.status === 'off';
          const go = hrefFor(n.c);
          return (
            <g key={n.c.id} className={'cx-node' + (hover === n.c.id ? ' hl' : '')} transform={`translate(${f(n.x)} ${f(n.y)})`}
              onMouseEnter={() => setHover(n.c.id)} onMouseLeave={() => setHover(null)} onClick={() => router.push(go)}>
              <g className="plate">
                <rect x="-27" y="-27" width="54" height="54" rx="16" fill="#ffffff" stroke="#e3e6e0" filter="url(#cx-shadow)" />
                <rect x="-20" y="-20" width="40" height="40" rx="11" fill={off ? '#e4e6e1' : br.c} />
                {!off && <rect x="-20" y="-20" width="40" height="20" rx="11" fill="#ffffff" opacity=".14" />}
                <text y="4.5" textAnchor="middle" fontSize={br.t.length > 2 ? 11 : 13} fontWeight="800" fill={off ? '#9a9e96' : '#ffffff'}>{br.t}</text>
                {(n.c.status === 'ok' || n.c.status === 'bad') && <circle className="cx-ping" cx="22" cy="-22" r="5" fill="none" stroke={st.c} strokeWidth="1.5" />}
                <circle cx="22" cy="-22" r="5" fill={st.c} stroke="#ffffff" strokeWidth="2" />
              </g>
              <text y="45" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={off ? '#8a8d86' : '#1c1d1b'}>{n.c.name.replace(' (Anthropic)', '')}</text>
              {n.c.id === 'bots' && bots.slice(0, 5).map((b, i, arr) => (
                <image key={b.id} href={iconUrl(avatarOf({ brain, icons }, b))} x={-(arr.length * 13) / 2 + i * 13 - 2} y={-49} width="17" height="17" />
              ))}
            </g>
          );
        })}
      </svg>
      {hov && (
        <div className="cx-tip" style={{ left: `${(hov.x / W) * 100}%`, top: `${(hov.y / H) * 100}%` }}>
          <b>{hov.c.name}</b><i style={{ background: STATUS[hov.c.status].c }}>{STATUS[hov.c.status].label}</i>
          <div style={{ opacity: 0.85, marginTop: 3 }}>{hov.c.detail}</div>
        </div>
      )}
    </div>
  );
}

/** Side panel next to the map: counts per status + what needs fixing, worst first. */
export function ConnectionList({ connections }: { connections: Conn[] }) {
  const count = (k: Conn['status']) => connections.filter((c) => c.status === k).length;
  const rank: Record<Conn['status'], number> = { bad: 0, warn: 1, off: 2, ok: 3 };
  const todo = connections.filter((c) => c.status !== 'ok').sort((a, b) => rank[a.status] - rank[b.status]);
  return (
    <div className="cx-side">
      <div className="cx-counts">
        {(['ok', 'warn', 'bad', 'off'] as const).map((k) => (
          <div key={k}><b style={{ color: k === 'off' ? '#8a8d86' : STATUS[k].c }}>{count(k)}</b><span>{k === 'ok' ? 'Live' : k === 'warn' ? 'Key lagbe' : k === 'bad' ? 'Error' : 'Off'}</span></div>
        ))}
      </div>
      <div className="cx-side-h">{todo.length ? 'Thik korte hobe' : 'Shob live'}</div>
      {todo.length === 0 && <div className="cc-row-s">Kono connection e somossa nei.</div>}
      <div className="cx-todo">
        {todo.map((c) => {
          const br = BRAND[c.id] ?? { c: '#6b6f68', t: c.name.slice(0, 2) };
          return (
            <a key={c.id} href={hrefFor(c)} title={c.detail}>
              <span className="m" style={{ background: c.status === 'off' ? '#e4e6e1' : br.c, color: c.status === 'off' ? '#9a9e96' : '#fff' }}>{br.t}</span>
              <span className="t"><b>{c.name.replace(' (Anthropic)', '')}</b><i>{c.detail}</i></span>
              <span className="d" style={{ background: STATUS[c.status].c }} />
            </a>
          );
        })}
      </div>
    </div>
  );
}
