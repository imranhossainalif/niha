'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { Overview } from '@/lib/cc/overview';
import { iconUrl, avatarOf } from '../bots/avatars';

type Conn = Overview['connections'][number];
const COLOR: Record<Conn['status'], string> = { ok: '#22a55a', warn: '#d98a14', bad: '#d8434a', off: '#b9bdb5' };
const HREF: Record<string, string> = { bots: '/agents', n8n: '/automations', anthropic: '/keys' };

/** Animated live map: EasyFounder core in the middle, every connection around it. Packets flow on live links;
 *  the bot server node carries its bots (Bean icons) on an orbit. */
export function ConnectionMap({ connections, bots, brain, icons }: { connections: Conn[]; bots: Overview['bots']; brain: string; icons: Record<string, string> }) {
  const [hover, setHover] = useState<string | null>(null);
  const W = 520, H = 330, cx = W / 2, cy = H / 2 + 4, rx = 196, ry = 118;
  const pos = connections.map((c, i) => {
    const a = -Math.PI / 2 + (i / connections.length) * Math.PI * 2;
    return { c, x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
  const botNode = pos.find((p) => p.c.id === 'bots');
  const hov = pos.find((p) => p.c.id === hover);
  const live = connections.filter((c) => c.status === 'ok' || c.status === 'warn').length;
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Live connection map">
        <defs>
          <radialGradient id="cm-core" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#4a4d48" /><stop offset="1" stopColor="#1c1d1b" /></radialGradient>
          <radialGradient id="cm-shine" cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#fff" stopOpacity=".45" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <filter id="cm-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="var(--cc-line)" strokeDasharray="2 6" />
        {pos.map(({ c, x, y }, i) => {
          const d = `M${cx},${cy} Q${(cx + x) / 2 + (y - cy) * 0.15},${(cy + y) / 2 - (x - cx) * 0.15} ${x},${y}`;
          const on = c.status === 'ok' || c.status === 'warn';
          return (
            <g key={c.id} opacity={hover && hover !== c.id ? 0.35 : 1} style={{ transition: 'opacity .2s' }}>
              <path id={'cm-p-' + c.id} d={d} fill="none" stroke={COLOR[c.status]} strokeWidth={on ? 2 : 1.5} strokeDasharray={on ? undefined : '4 5'} opacity={on ? 0.55 : 0.8} />
              {on && [0, 1].map((k) => (
                <circle key={k} r="3.6" fill={COLOR[c.status]} filter="url(#cm-glow)">
                  <animateMotion dur={`${2.2 + (i % 3) * 0.5}s`} repeatCount="indefinite" begin={`${k * 1.1 + i * 0.17}s`} keyPoints={k ? '1;0' : '0;1'} keyTimes="0;1" calcMode="linear"><mpath href={'#cm-p-' + c.id} /></animateMotion>
                </circle>
              ))}
              {c.status === 'bad' && <circle r="3.4" fill={COLOR.bad}><animateMotion dur="1.6s" repeatCount="indefinite"><mpath href={'#cm-p-' + c.id} /></animateMotion><animate attributeName="opacity" values="1;0;1" dur="0.8s" repeatCount="indefinite" /></circle>}
            </g>
          );
        })}
        {/* bots orbiting the bot server node */}
        {botNode && bots.length > 0 && (
          <g>
            {bots.slice(0, 8).map((b, i, arr) => {
              const a0 = (i / arr.length) * 360;
              return (
                <g key={b.id}>
                  <g transform={`translate(${botNode.x} ${botNode.y})`}>
                    <g>
                      <animateTransform attributeName="transform" type="rotate" from={a0} to={a0 + 360} dur="28s" repeatCount="indefinite" />
                      <g transform="translate(0 -46)">
                        <g>
                          <animateTransform attributeName="transform" type="rotate" from={-a0} to={-a0 - 360} dur="28s" repeatCount="indefinite" />
                          <image href={iconUrl(avatarOf({ brain, icons }, b))} x="-13" y="-13" width="26" height="26"><title>{b.name}</title></image>
                        </g>
                      </g>
                    </g>
                  </g>
                </g>
              );
            })}
          </g>
        )}
        {/* core */}
        <circle cx={cx} cy={cy} r="44" fill="var(--cc-green)" opacity=".12"><animate attributeName="r" values="40;52;40" dur="2.6s" repeatCount="indefinite" /><animate attributeName="opacity" values=".18;0;.18" dur="2.6s" repeatCount="indefinite" /></circle>
        <circle cx={cx} cy={cy} r="42" fill="url(#cm-core)" />
        <text x={cx} y={cy - 3} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">EasyFounder</text>
        <text x={cx} y={cy + 13} textAnchor="middle" fontSize="10.5" fill="#cfd2cc">{live}/{connections.length} live</text>
        {pos.map(({ c, x, y }) => (
          <g key={c.id} transform={`translate(${x} ${y})`} style={{ cursor: 'pointer' }} onMouseEnter={() => setHover(c.id)} onMouseLeave={() => setHover(null)}>
            {(c.status === 'ok' || c.status === 'warn') && <circle r="20" fill={COLOR[c.status]} opacity=".15"><animate attributeName="r" values="17;24;17" dur="2.4s" repeatCount="indefinite" /></circle>}
            <circle r="17" fill={c.status === 'off' ? 'var(--cc-panel)' : COLOR[c.status]} stroke={COLOR[c.status]} strokeWidth="2.5" />
            <circle r="17" fill="url(#cm-shine)" opacity={c.status === 'off' ? 0 : 1} />
            <text textAnchor="middle" y="4.5" fontSize="12" fontWeight="800" fill={c.status === 'off' ? COLOR.off : '#fff'}>{c.name.slice(0, 2).toUpperCase()}</text>
            <text textAnchor="middle" y={y > cy ? 33 : -25} fontSize="11" fontWeight="600" fill="var(--cc-fg)">{c.name}</text>
          </g>
        ))}
      </svg>
      {hov && (
        <div style={{ position: 'absolute', left: `${(hov.x / W) * 100}%`, top: `${(hov.y / H) * 100}%`, transform: 'translate(-50%, 14px)', background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)', padding: '8px 10px', borderRadius: 10, fontSize: 12, maxWidth: 220, pointerEvents: 'none', zIndex: 2, boxShadow: '0 6px 20px rgba(0,0,0,.25)' }}>
          <b>{hov.c.name}</b><div style={{ opacity: 0.8 }}>{hov.c.detail}</div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, marginTop: 4 }} className="cc-muted">
        {(['ok', 'warn', 'bad', 'off'] as const).map((s) => <span key={s} style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><span style={{ width: 8, height: 8, borderRadius: 9, background: COLOR[s] }} />{{ ok: 'Live', warn: 'Online, key needed', bad: 'Error', off: 'Not connected' }[s]}</span>)}
        <span style={{ marginLeft: 'auto' }}>{pos.filter((p) => HREF[p.c.id]).map((p) => <Link key={p.c.id} href={HREF[p.c.id]} style={{ marginLeft: 10, textDecoration: 'underline' }}>{p.c.name}</Link>)}</span>
      </div>
    </div>
  );
}
