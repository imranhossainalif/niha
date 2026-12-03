// "Bean family" bot icons: one original soft-3D clay character (bean body, sprout on top, shiny eyes, blush, little feet)
// in many colours, each holding the tool of its job. Pure SVG strings, so they render the same on the server, in an <img>
// and in tests. An icon key is "bean:<color>:<prop>:<top>".

export const BEAN_COLORS: Record<string, string> = {
  orange: '#ff8a3d', pink: '#ff5fa2', coral: '#ff6b5a', blue: '#3d6bff', teal: '#33c3bd', purple: '#8b5cf6',
  green: '#3fbf68', yellow: '#ffbe2e', mint: '#4fd9a8', navy: '#3e4c9a', lilac: '#b98cff', peach: '#ff9f7a',
};
export const BEAN_PROPS = ['none', 'chat', 'mail', 'chart', 'code', 'receipt', 'search', 'pencil', 'calendar', 'money', 'heart', 'bulb', 'megaphone', 'camera'] as const;
export const BEAN_TOPS = ['sprout', 'crown', 'antenna', 'bow', 'none'] as const;
export type BeanProp = (typeof BEAN_PROPS)[number];
export type BeanTop = (typeof BEAN_TOPS)[number];
export type Bean = { color: string; prop: BeanProp; top: BeanTop };

export const beanKey = (b: Bean) => `bean:${b.color}:${b.prop}:${b.top}`;
export function parseBean(v?: string | null): Bean | null {
  const m = /^bean:([a-z]+):([a-z]+):([a-z]+)$/.exec(v || '');
  if (!m || !BEAN_COLORS[m[1]] || !(BEAN_PROPS as readonly string[]).includes(m[2]) || !(BEAN_TOPS as readonly string[]).includes(m[3])) return null;
  return { color: m[1], prop: m[2] as BeanProp, top: m[3] as BeanTop };
}

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const PROP_WORDS: [RegExp, BeanProp][] = [
  [/sales|lead|outreach|crm/i, 'megaphone'], [/inbox|mail|email/i, 'mail'], [/code|dev|engineer|web|site/i, 'code'],
  [/financ|expense|account|money|budget|loan/i, 'money'], [/invoice|receipt|bill/i, 'receipt'], [/research|search|seo|analy/i, 'search'],
  [/ads?\b|media|growth|report|data|metric/i, 'chart'], [/content|writ|copy|blog|script/i, 'pencil'], [/support|customer|help|care/i, 'chat'],
  [/schedul|calendar|plan|ops|operation/i, 'calendar'], [/social|video|design|creative|photo/i, 'camera'], [/hr|team|people|talent/i, 'heart'],
];
/** Default icon for a bot that has not picked one: colour from its name, tool from its job words, crown for the Brain. */
export function defaultBean(name: string, isBrain = false): Bean {
  const colors = Object.keys(BEAN_COLORS);
  if (isBrain) return { color: 'purple', prop: 'bulb', top: 'crown' };
  const prop = PROP_WORDS.find(([re]) => re.test(name))?.[1] ?? 'chat';
  return { color: colors[hash(name.toLowerCase()) % colors.length], prop, top: 'sprout' };
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const INK = '#22252b';
function propSvg(p: BeanProp, c: string): string {
  const card = (w: number, h: number, inner: string, x = 100 - w / 2, y = 120) =>
    `<g filter="url(#ps)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="url(#pw)"/>${inner}</g>`;
  switch (p) {
    case 'none': return '';
    case 'chat': return `<g filter="url(#ps)"><path d="M70 120h60a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H96l-12 9v-9H70a8 8 0 0 1-8-8v-22a8 8 0 0 1 8-8z" fill="url(#pw)"/><circle cx="86" cy="139" r="3.6" fill="${c}"/><circle cx="100" cy="139" r="3.6" fill="${c}"/><circle cx="114" cy="139" r="3.6" fill="${c}"/></g>`;
    case 'mail': return card(64, 42, `<path d="M70 124l30 20 30-20" fill="none" stroke="#c9ced8" stroke-width="3" stroke-linejoin="round"/>`);
    case 'chart': return card(56, 42, `<rect x="83" y="138" width="7" height="16" rx="3" fill="#3d7bff"/><rect x="96" y="129" width="7" height="25" rx="3" fill="#3d7bff"/><rect x="109" y="134" width="7" height="20" rx="3" fill="#7aa5ff"/>`, 72);
    case 'code': return card(58, 42, `<path d="M90 133l-8 8 8 8M110 133l8 8-8 8M103 130l-6 22" fill="none" stroke="#7c5cff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`, 71);
    case 'receipt': return `<g filter="url(#ps)"><path d="M78 116h44v44l-5.5-4-5.5 4-5.5-4-5.5 4-5.5-4-5.5 4-5.5-4-5.5 4z" fill="url(#pw)"/><path d="M86 127h28M86 135h28M86 143h18" stroke="#c9ced8" stroke-width="3" stroke-linecap="round"/></g>`;
    case 'search': return `<g filter="url(#ps)"><circle cx="96" cy="136" r="16" fill="url(#pw)" stroke="#e7ebf1" stroke-width="2"/><circle cx="96" cy="136" r="10" fill="#d6ecff"/><circle cx="92" cy="132" r="3" fill="#fff"/><path d="M108 148l12 12" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g>`;
    case 'pencil': return `<g filter="url(#ps)" transform="rotate(-35 100 140)"><rect x="70" y="133" width="52" height="14" rx="4" fill="#ffc94d"/><rect x="70" y="133" width="10" height="14" rx="3" fill="#ff8fab"/><path d="M122 133l14 7-14 7z" fill="#f3d7b0"/><path d="M131 137.5l5 2.5-5 2.5z" fill="${INK}"/></g>`;
    case 'calendar': return card(52, 44, `<rect x="74" y="120" width="52" height="11" rx="5" fill="#ff6b6b"/><g fill="#c9ced8"><circle cx="86" cy="140" r="3"/><circle cx="100" cy="140" r="3"/><circle cx="114" cy="140" r="3"/><circle cx="86" cy="152" r="3"/><circle cx="100" cy="152" r="3" fill="#ff6b6b"/></g>`, 74);
    case 'money': return `<g filter="url(#ps)"><ellipse cx="100" cy="150" rx="22" ry="7" fill="#e0a613"/><rect x="78" y="140" width="44" height="10" fill="#e0a613"/><ellipse cx="100" cy="140" rx="22" ry="7" fill="#ffd24a"/><ellipse cx="100" cy="132" rx="22" ry="7" fill="#e0a613"/><rect x="78" y="124" width="44" height="8" fill="#e0a613"/><ellipse cx="100" cy="124" rx="22" ry="7" fill="#ffd24a"/><text x="100" y="128.5" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="#b9820a">৳</text></g>`;
    case 'heart': return `<g filter="url(#ps)"><path d="M100 160c-20-12-30-22-30-33 0-8 6-13 13-13 7 0 12 5 17 10 5-5 10-10 17-10 7 0 13 5 13 13 0 11-10 21-30 33z" fill="#ff5c7c"/><ellipse cx="86" cy="123" rx="5" ry="3" fill="#fff" opacity=".6"/></g>`;
    case 'bulb': return `<g filter="url(#ps)"><circle cx="100" cy="132" r="17" fill="#ffe066"/><circle cx="94" cy="126" r="5" fill="#fff" opacity=".75"/><rect x="91" y="146" width="18" height="12" rx="3" fill="#b8bec9"/><path d="M92 151h16" stroke="#8e95a1" stroke-width="2"/></g>`;
    case 'megaphone': return `<g filter="url(#ps)"><path d="M78 130l34-14v42l-34-14z" fill="url(#pw)"/><rect x="70" y="128" width="12" height="18" rx="4" fill="#ff6b6b"/><path d="M118 128c5 3 5 15 0 18" stroke="#c9ced8" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    case 'camera': return card(56, 40, `<rect x="88" y="116" width="16" height="7" rx="3" fill="#e7ebf1"/><circle cx="100" cy="140" r="11" fill="${INK}"/><circle cx="100" cy="140" r="6" fill="#5b7cff"/><circle cx="97" cy="137" r="2" fill="#fff"/>`, 72);
  }
}

function topSvg(t: BeanTop, c: string): string {
  switch (t) {
    case 'none': return '';
    case 'sprout': return `<path d="M100 42c0-6 0-10 1-14" stroke="#3a9a4f" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M101 30c-4-10-14-13-22-11 2 9 11 14 22 11z" fill="url(#lf)"/><path d="M101 28c4-11 15-15 24-12-2 10-13 15-24 12z" fill="url(#lf)"/>`;
    case 'crown': return `<g filter="url(#ps)"><path d="M78 44l-4-24 14 10 12-16 12 16 14-10-4 24z" fill="url(#cr)" stroke="#d8941c" stroke-width="1.5" stroke-linejoin="round"/><circle cx="100" cy="34" r="3.5" fill="#ff5c7c"/><circle cx="85" cy="38" r="2.4" fill="#5bc0ff"/><circle cx="115" cy="38" r="2.4" fill="#5bc0ff"/></g>`;
    case 'antenna': return `<path d="M100 42V24" stroke="${shade(c, -0.25)}" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="20" r="8" fill="url(#ab)"/><circle cx="97" cy="17" r="2.6" fill="#fff" opacity=".8"/>`;
    case 'bow': return `<g transform="translate(118 46) rotate(18)"><path d="M0 0l-16-9v18zM0 0l16-9v18z" fill="#ff6fa3"/><circle r="5" fill="#ff8fbb"/></g>`;
  }
}

export function beanSvg(b: Bean): string {
  const c = BEAN_COLORS[b.color] ?? BEAN_COLORS.orange;
  const hi = shade(c, 0.42), mid = c, lo = shade(c, -0.28), deep = shade(c, -0.42);
  const body = 'M100 40C141 40 163 74 165 112C167 148 150 168 100 168C50 168 33 148 35 112C37 74 59 40 100 40Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
<defs>
<radialGradient id="bd" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient>
<radialGradient id="lm" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${hi}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></radialGradient>
<linearGradient id="bs" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>
<linearGradient id="pw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e8ecf2"/></linearGradient>
<linearGradient id="lf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ee07a"/><stop offset="1" stop-color="#3aa955"/></linearGradient>
<linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#f5b52e"/></linearGradient>
<radialGradient id="ab" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff6a8"/><stop offset="1" stop-color="#ffc53d"/></radialGradient>
<radialGradient id="ey" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#4a4f5a"/><stop offset="1" stop-color="#15171b"/></radialGradient>
<filter id="sb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="hb"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="bl"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="ps" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#000" flood-opacity=".18"/></filter>
<clipPath id="bc"><path d="${body}"/></clipPath>
</defs>
<ellipse cx="100" cy="182" rx="56" ry="8" fill="#000" opacity=".16" filter="url(#sb)"/>
<ellipse cx="78" cy="172" rx="15" ry="9" fill="url(#lm)"/><ellipse cx="122" cy="172" rx="15" ry="9" fill="url(#lm)"/>
${b.top === 'bow' ? '' : topSvg(b.top, c)}
<path d="${body}" fill="url(#bd)"/>
<rect x="30" y="40" width="140" height="130" fill="url(#bs)" clip-path="url(#bc)"/>
<ellipse cx="74" cy="66" rx="16" ry="10" fill="#fff" opacity=".38" filter="url(#hb)" transform="rotate(-28 74 66)"/>
<ellipse cx="66" cy="110" rx="9" ry="5" fill="#ff6f91" opacity=".42" filter="url(#bl)"/><ellipse cx="134" cy="110" rx="9" ry="5" fill="#ff6f91" opacity=".42" filter="url(#bl)"/>
<ellipse cx="81" cy="92" rx="9.5" ry="12" fill="url(#ey)"/><ellipse cx="119" cy="92" rx="9.5" ry="12" fill="url(#ey)"/>
<circle cx="85" cy="86.5" r="4" fill="#fff"/><circle cx="123" cy="86.5" r="4" fill="#fff"/><circle cx="78" cy="98" r="1.8" fill="#fff" opacity=".85"/><circle cx="116" cy="98" r="1.8" fill="#fff" opacity=".85"/>
<path d="M94 109q6 5 12 0" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
${b.top === 'bow' ? topSvg('bow', c) : ''}
${propSvg(b.prop, c)}
${b.prop === 'none' ? '' : `<circle cx="66" cy="142" r="13" fill="url(#lm)"/><circle cx="134" cy="142" r="13" fill="url(#lm)"/><ellipse cx="63" cy="137" rx="4" ry="3" fill="#fff" opacity=".3" filter="url(#bl)"/><ellipse cx="131" cy="137" rx="4" ry="3" fill="#fff" opacity=".3" filter="url(#bl)"/>`}
</svg>`;
}
