'use client';
// Overview → Connections. EasyFounder hub in the middle; AI models on the left, bots / tools / data on the right.
// Each link is drawn from the real card positions (measured, so it stays right at any width); live links carry a
// soft flow of particles, warnings flow slower in amber, errors blink red, unconnected ones are a faint dotted line.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Overview } from '@/lib/cc/overview';
import { iconUrl, avatarOf } from '../bots/avatars';
import './connmap.css';

type Conn = Overview['connections'][number];
const STATUS: Record<Conn['status'], { c: string; label: string }> = {
  ok: { c: '#22a55a', label: 'Live' }, warn: { c: '#d98a14', label: 'Online, key lagbe' }, bad: { c: '#d8434a', label: 'Error' }, off: { c: '#b9bdb5', label: 'Connect hoy nai' },
};
const BRAND: Record<string, { c: string; t: string }> = {
  anthropic: { c: '#d97757', t: 'Cl' }, openai: { c: '#10a37f', t: 'GPT' }, deepseek: { c: '#4d6bfe', t: 'DS' }, gemini: { c: '#5b7cf6', t: 'Ge' },
  xai: { c: '#2b2c2a', t: 'X' }, openrouter: { c: '#6467f2', t: 'OR' }, bots: { c: '#8b6ef0', t: 'Bot' }, n8n: { c: '#ea4b71', t: 'n8n' },
  meta_page: { c: '#0866ff', t: 'M' }, social: { c: '#e1306c', t: 'So' }, nuport: { c: '#f08c2e', t: 'Nu' }, sheets: { c: '#0f9d58', t: 'Sh' }, worker: { c: '#5b5f5a', t: 'W' },
};
const HREF: Record<string, string> = { bots: '/agents', n8n: '/automations', anthropic: '/keys', openai: '/keys', deepseek: '/keys', gemini: '/keys', xai: '/keys', openrouter: '/keys', worker: '/automations', social: '/social/kidscare' };

type Pt = { x: number; y: number };
type Geo = { w: number; h: number; hub: Pt; nodes: Record<string, Pt & { side: 'l' | 'r' }> };

export function ConnectionMap({ connections, bots, brain, icons }: { connections: Conn[]; bots: Overview['bots']; brain: string; icons: Record<string, string> }) {
  const [hover, setHover] = useState<string | null>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const hubRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLElement | null>>({});
  const left = connections.filter((c) => c.kind === 'model');
  const right = connections.filter((c) => c.kind !== 'model');
  const live = connections.filter((c) => c.status === 'ok').length;

  const measure = useCallback(() => {
    const b = box.current, hub = hubRef.current;
    if (!b || !hub) return;
    const br = b.getBoundingClientRect(), hr = hub.getBoundingClientRect();
    const nodes: Geo['nodes'] = {};
    for (const c of connections) {
      const el = nodeRefs.current[c.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const side = c.kind === 'model' ? 'l' : 'r';
      nodes[c.id] = { side, x: (side === 'l' ? r.right : r.left) - br.left, y: r.top + r.height / 2 - br.top };
    }
    setGeo({ w: br.width, h: br.height, hub: { x: hr.left + hr.width / 2 - br.left, y: hr.top + hr.height / 2 - br.top }, nodes });
  }, [connections]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [measure]);

  const path = (n: Geo['nodes'][string], hub: Pt) => {
    const dir = n.side === 'l' ? 1 : -1;
    const ex = hub.x - dir * 40, ey = hub.y + (n.y - hub.y) * 0.22;
    const k = Math.abs(ex - n.x) * 0.55;
    return `M${n.x + dir * 2},${n.y} C${n.x + dir * k},${n.y} ${ex - dir * k},${ey} ${ex},${ey}`;
  };

  const card = (c: Conn) => {
    const st = STATUS[c.status], br = BRAND[c.id] ?? { c: '#6b6f68', t: c.name.slice(0, 2) };
    const inner = (
      <>
        <span className="cm-tile">{br.t}</span>
        <span className="cm-txt">
          <b>{c.name.replace(' (Anthropic)', '')}</b>
          <span>{c.detail}</span>
          {c.id === 'bots' && bots.length > 0 && (
            <span className="cm-bots">{bots.slice(0, 5).map((b) => <img key={b.id} src={iconUrl(avatarOf({ brain, icons }, b))} alt={b.name} title={b.name} />)}{bots.length > 5 && <em>+{bots.length - 5}</em>}</span>
          )}
        </span>
        <span className={'cm-dot' + (c.status === 'ok' || c.status === 'bad' ? ' pulse' : '')} style={{ ['--s' as string]: st.c }} title={st.label} />
      </>
    );
    const props = {
      className: `cm-node ${c.status}${hover === c.id ? ' hl' : ''}`, style: { ['--b' as string]: br.c }, title: `${c.name} · ${st.label}\n${c.detail}`,
      onMouseEnter: () => setHover(c.id), onMouseLeave: () => setHover(null),
      ref: (el: HTMLElement | null) => { nodeRefs.current[c.id] = el; },
    };
    return HREF[c.id] ? <Link key={c.id} href={HREF[c.id]} {...props}>{inner}</Link> : <div key={c.id} {...props}>{inner}</div>;
  };

  const R = 52, C = 2 * Math.PI * R;
  return (
    <div>
      <div ref={box} className={'cm' + (hover ? ' dim' : '')} aria-label="Live connection map">
        {geo && (
          <svg className="cm-svg" viewBox={`0 0 ${geo.w} ${geo.h}`} preserveAspectRatio="none">
            <defs>
              <filter id="cm-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            {connections.map((c, i) => {
              const n = geo.nodes[c.id];
              if (!n) return null;
              const d = path(n, geo.hub), col = STATUS[c.status].c, hl = hover === c.id ? ' hl' : '';
              const id = 'cm-path-' + c.id;
              return (
                <g key={c.id}>
                  <path id={id} d={d} className={'cm-link' + hl + (c.status === 'bad' ? ' cm-bad' : '')} stroke={col}
                    strokeWidth={hover === c.id ? 2.4 : c.status === 'off' ? 1.2 : 1.6} opacity={c.status === 'off' ? 0.55 : 0.32} strokeDasharray={c.status === 'off' ? '3 5' : c.status === 'bad' ? '5 4' : undefined} />
                  {(c.status === 'ok' || c.status === 'warn') && (
                    <>
                      <path d={d} className={'cm-flow' + hl + (n.side === 'l' ? ' rev' : '')} stroke={col} strokeWidth={2.6} opacity={0.75} style={{ animationDuration: c.status === 'warn' ? '2.6s' : `${1.2 + (i % 4) * 0.15}s` }} />
                      <circle r={3.2} fill={col} filter="url(#cm-glow)" className={'cm-spark' + hl}>
                        <animateMotion dur={`${c.status === 'warn' ? 4.2 : 2.6 + (i % 3) * 0.4}s`} repeatCount="indefinite" begin={`${(i * 0.37) % 2}s`} keyPoints={n.side === 'l' ? '1;0' : '0;1'} keyTimes="0;1" calcMode="spline" keySplines="0.4 0 0.2 1"><mpath href={'#' + id} /></animateMotion>
                      </circle>
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        <div className="cm-col l"><div className="cm-colh">AI models</div>{left.map((c) => card(c))}</div>
        <div className="cm-hub" ref={hubRef}>
          <span className="cm-halo" /><span className="cm-halo b" />
          <svg className="cm-ringsvg" viewBox="0 0 118 118" width="118" height="118">
            <defs><linearGradient id="cm-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5fd38a" /><stop offset="1" stopColor="#1f9a52" /></linearGradient></defs>
            <circle cx="59" cy="59" r={R} fill="none" stroke="var(--cc-line)" strokeWidth="4" />
            <circle cx="59" cy="59" r={R} fill="none" stroke="url(#cm-ring)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(live / Math.max(1, connections.length)) * C} ${C}`} style={{ transition: 'stroke-dasharray .8s ease' }} />
          </svg>
          <div className="cm-hub-core">
            <div>
              <img src="/brand/mark-white.png" alt="" />
              <b>{live}/{connections.length}</b>
              <span>LIVE</span>
            </div>
          </div>
        </div>
        <div className="cm-col r"><div className="cm-colh">Bots, tools o data</div>{right.map((c) => card(c))}</div>
      </div>
      <div className="cm-legend">
        {(['ok', 'warn', 'bad', 'off'] as const).map((s) => {
          const n = connections.filter((c) => c.status === s).length;
          return n ? <span key={s}><i style={{ background: STATUS[s].c }} />{STATUS[s].label} <b>{n}</b></span> : null;
        })}
        <Link href="/integrations">Sob connection →</Link>
      </div>
    </div>
  );
}
