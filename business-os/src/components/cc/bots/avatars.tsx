// Cute bot icon library (original SVG designs, drawn from parts). Each preset = body shape + face + top + colour.
// A bot's choice is stored in bot_profiles/<botId>.icon; without one, a preset is picked from the bot id.

type Shape = 'round' | 'square' | 'capsule' | 'blob' | 'tv';
type Eyes = 'dots' | 'happy' | 'visor' | 'cyclops' | 'hearts' | 'stars' | 'wink' | 'sleepy' | 'big';
type Mouth = 'smile' | 'o' | 'flat' | 'grin' | 'cat' | 'none' | 'tongue';
type Top = 'ball' | 'bolt' | 'none' | 'ears' | 'leaf' | 'two' | 'cap' | 'bunny' | 'propeller' | 'crown';
export type AvatarPreset = { id: string; name: string; shape: Shape; eyes: Eyes; mouth: Mouth; top: Top; color: string; cheeks?: boolean };

export const AVATARS: AvatarPreset[] = [
  { id: 'pip', name: 'Pip', shape: 'round', eyes: 'dots', mouth: 'smile', top: 'ball', color: '#7cc08a', cheeks: true },
  { id: 'bolt', name: 'Bolt', shape: 'square', eyes: 'visor', mouth: 'flat', top: 'bolt', color: '#f2b84b' },
  { id: 'mochi', name: 'Mochi', shape: 'blob', eyes: 'happy', mouth: 'cat', top: 'none', color: '#f4a6b8', cheeks: true },
  { id: 'nova', name: 'Nova', shape: 'capsule', eyes: 'stars', mouth: 'o', top: 'two', color: '#8b8ff0' },
  { id: 'kit', name: 'Kit', shape: 'round', eyes: 'big', mouth: 'cat', top: 'ears', color: '#f39a5b', cheeks: true },
  { id: 'byte', name: 'Byte', shape: 'tv', eyes: 'dots', mouth: 'grin', top: 'two', color: '#5fb3d9' },
  { id: 'sprout', name: 'Sprout', shape: 'blob', eyes: 'dots', mouth: 'smile', top: 'leaf', color: '#9bd47a', cheeks: true },
  { id: 'cyclo', name: 'Cyclo', shape: 'round', eyes: 'cyclops', mouth: 'smile', top: 'ball', color: '#6fd1c3' },
  { id: 'luv', name: 'Luv', shape: 'round', eyes: 'hearts', mouth: 'tongue', top: 'none', color: '#f07f9c', cheeks: true },
  { id: 'sage', name: 'Sage', shape: 'square', eyes: 'sleepy', mouth: 'flat', top: 'cap', color: '#a7a3c9' },
  { id: 'zip', name: 'Zip', shape: 'capsule', eyes: 'wink', mouth: 'grin', top: 'propeller', color: '#f6d35b' },
  { id: 'boss', name: 'Boss', shape: 'square', eyes: 'visor', mouth: 'smile', top: 'crown', color: '#2f3130' },
  { id: 'hop', name: 'Hop', shape: 'blob', eyes: 'big', mouth: 'o', top: 'bunny', color: '#d9c7f2', cheeks: true },
  { id: 'dot', name: 'Dot', shape: 'round', eyes: 'dots', mouth: 'o', top: 'none', color: '#5c9cf5' },
  { id: 'tako', name: 'Tako', shape: 'blob', eyes: 'happy', mouth: 'tongue', top: 'ball', color: '#ff8a7a', cheeks: true },
  { id: 'gizmo', name: 'Gizmo', shape: 'tv', eyes: 'cyclops', mouth: 'flat', top: 'bolt', color: '#b5c9a9' },
  { id: 'luna', name: 'Luna', shape: 'capsule', eyes: 'sleepy', mouth: 'smile', top: 'two', color: '#4c5a8a' },
  { id: 'peach', name: 'Peach', shape: 'round', eyes: 'wink', mouth: 'smile', top: 'leaf', color: '#ffb48a', cheeks: true },
  { id: 'rex', name: 'Rex', shape: 'square', eyes: 'big', mouth: 'grin', top: 'two', color: '#5bbf84' },
  { id: 'coco', name: 'Coco', shape: 'blob', eyes: 'dots', mouth: 'cat', top: 'ears', color: '#a9805d', cheeks: true },
  { id: 'astro', name: 'Astro', shape: 'capsule', eyes: 'visor', mouth: 'none', top: 'ball', color: '#c9d6e8' },
  { id: 'chip', name: 'Chip', shape: 'square', eyes: 'dots', mouth: 'smile', top: 'propeller', color: '#7fd0f0' },
  { id: 'star', name: 'Star', shape: 'round', eyes: 'stars', mouth: 'grin', top: 'crown', color: '#c79bf2' },
  { id: 'brain', name: 'Brain', shape: 'round', eyes: 'happy', mouth: 'smile', top: 'crown', color: '#ef8fb4', cheeks: true },
];

const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const presetFor = (botId: string, icon?: string | null) => AVATARS.find((a) => a.id === icon) ?? AVATARS[hash(botId) % AVATARS.length];

/** Ink colour that stays readable on the body colour. */
function ink(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.55 ? '#1f2120' : '#ffffff';
}

export function BotAvatar({ preset, size = 40, title }: { preset: AvatarPreset; size?: number; title?: string }) {
  const { shape, eyes, mouth, top, color, cheeks } = preset;
  const k = ink(color);
  const face = shape === 'tv' ? '#1f2a2e' : 'none';
  const fk = shape === 'tv' ? '#9ff0c8' : k;
  const body = {
    round: <circle cx="50" cy="56" r="34" fill={color} />,
    square: <rect x="17" y="24" width="66" height="62" rx="16" fill={color} />,
    capsule: <rect x="20" y="20" width="60" height="68" rx="30" fill={color} />,
    blob: <path d="M50 22c20 0 34 14 34 34 0 22-14 32-34 32S16 78 16 56c0-20 14-34 34-34z" fill={color} />,
    tv: <><rect x="14" y="26" width="72" height="58" rx="12" fill={color} /><rect x="22" y="34" width="56" height="42" rx="8" fill={face} /></>,
  }[shape];
  const topEl = {
    none: null,
    ball: <><line x1="50" y1="22" x2="50" y2="10" stroke={color} strokeWidth="4" strokeLinecap="round" /><circle cx="50" cy="9" r="6" fill={color} /><circle cx="48" cy="7" r="2" fill="#fff" opacity=".7" /></>,
    bolt: <path d="M53 2 41 16h8l-4 10 12-14h-8z" fill={color} stroke={k} strokeWidth="1.5" strokeLinejoin="round" />,
    ears: <><path d="M24 34 22 12l18 12z" fill={color} /><path d="M76 34l2-22-18 12z" fill={color} /></>,
    leaf: <><line x1="50" y1="22" x2="50" y2="12" stroke="#4b8b3b" strokeWidth="3" /><path d="M50 13c4-9 13-10 17-9-1 7-8 12-17 9z" fill="#6cc04a" /></>,
    two: <><line x1="36" y1="24" x2="30" y2="10" stroke={color} strokeWidth="3.5" strokeLinecap="round" /><line x1="64" y1="24" x2="70" y2="10" stroke={color} strokeWidth="3.5" strokeLinecap="round" /><circle cx="30" cy="9" r="4.5" fill={color} /><circle cx="70" cy="9" r="4.5" fill={color} /></>,
    cap: <path d="M24 30c4-14 48-14 52 0l10 2c2 1 1 4-1 4H22z" fill={k} opacity=".85" />,
    bunny: <><ellipse cx="36" cy="14" rx="7" ry="16" fill={color} /><ellipse cx="64" cy="14" rx="7" ry="16" fill={color} /><ellipse cx="36" cy="15" rx="3" ry="10" fill="#fff" opacity=".45" /><ellipse cx="64" cy="15" rx="3" ry="10" fill="#fff" opacity=".45" /></>,
    propeller: <><line x1="50" y1="22" x2="50" y2="12" stroke={k} strokeWidth="3" /><ellipse cx="40" cy="10" rx="10" ry="3.5" fill="#ef6b6b" /><ellipse cx="60" cy="10" rx="10" ry="3.5" fill="#4fa3e8" /><circle cx="50" cy="10" r="3" fill={k} /></>,
    crown: <path d="M30 26 33 8l10 10 7-12 7 12 10-10 3 18z" fill="#f5c542" stroke="#d99a1e" strokeWidth="1.5" strokeLinejoin="round" />,
  }[top];
  const y = shape === 'tv' ? 50 : 52;
  const eyeEl = {
    dots: <><circle cx="38" cy={y} r="5" fill={fk} /><circle cx="62" cy={y} r="5" fill={fk} /></>,
    big: <><circle cx="38" cy={y} r="8" fill="#fff" /><circle cx="62" cy={y} r="8" fill="#fff" /><circle cx="39" cy={y + 1} r="4.5" fill="#1f2120" /><circle cx="63" cy={y + 1} r="4.5" fill="#1f2120" /><circle cx="40.5" cy={y - 1} r="1.6" fill="#fff" /><circle cx="64.5" cy={y - 1} r="1.6" fill="#fff" /></>,
    happy: <><path d={`M32 ${y + 2}q6-8 12 0`} stroke={fk} strokeWidth="3.5" fill="none" strokeLinecap="round" /><path d={`M56 ${y + 2}q6-8 12 0`} stroke={fk} strokeWidth="3.5" fill="none" strokeLinecap="round" /></>,
    visor: <><rect x="28" y={y - 7} width="44" height="14" rx="7" fill="#1f2a2e" /><rect x="34" y={y - 3} width="10" height="6" rx="3" fill="#7ff0d0" /><rect x="56" y={y - 3} width="10" height="6" rx="3" fill="#7ff0d0" /></>,
    cyclops: <><circle cx="50" cy={y} r="11" fill="#fff" /><circle cx="51" cy={y + 1} r="6" fill="#1f2120" /><circle cx="53" cy={y - 2} r="2" fill="#fff" /></>,
    hearts: <><path d={`M38 ${y + 6}l-6-6a3.5 3.5 0 0 1 6-4 3.5 3.5 0 0 1 6 4z`} fill="#e0335b" /><path d={`M62 ${y + 6}l-6-6a3.5 3.5 0 0 1 6-4 3.5 3.5 0 0 1 6 4z`} fill="#e0335b" /></>,
    stars: <><path d={`M38 ${y - 7}l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5z`} fill="#ffe27a" /><path d={`M62 ${y - 7}l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5z`} fill="#ffe27a" /></>,
    wink: <><circle cx="38" cy={y} r="5" fill={fk} /><path d={`M56 ${y}h12`} stroke={fk} strokeWidth="3.5" strokeLinecap="round" /></>,
    sleepy: <><path d={`M32 ${y - 1}q6 6 12 0`} stroke={fk} strokeWidth="3.5" fill="none" strokeLinecap="round" /><path d={`M56 ${y - 1}q6 6 12 0`} stroke={fk} strokeWidth="3.5" fill="none" strokeLinecap="round" /></>,
  }[eyes];
  const my = y + 15;
  const mouthEl = {
    none: null,
    smile: <path d={`M42 ${my - 2}q8 7 16 0`} stroke={fk} strokeWidth="3.2" fill="none" strokeLinecap="round" />,
    o: <ellipse cx="50" cy={my} rx="4" ry="4.5" fill={fk} />,
    flat: <path d={`M43 ${my}h14`} stroke={fk} strokeWidth="3.2" strokeLinecap="round" />,
    grin: <path d={`M40 ${my - 3}h20q-2 10-10 10t-10-10z`} fill="#fff" stroke={fk} strokeWidth="2" strokeLinejoin="round" />,
    cat: <path d={`M42 ${my - 3}q4 5 8 0q4 5 8 0`} stroke={fk} strokeWidth="3" fill="none" strokeLinecap="round" />,
    tongue: <><path d={`M42 ${my - 3}q8 9 16 0z`} fill={fk} /><path d={`M47 ${my + 1}q3 5 6 0z`} fill="#ff7a93" /></>,
  }[mouth];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={title ?? preset.name} style={{ flex: 'none', display: 'block' }}>
      {topEl}
      {body}
      {cheeks && shape !== 'tv' && <><ellipse cx="29" cy={y + 9} rx="5" ry="3" fill="#ff7a93" opacity=".45" /><ellipse cx="71" cy={y + 9} rx="5" ry="3" fill="#ff7a93" opacity=".45" /></>}
      {eyeEl}
      {mouthEl}
    </svg>
  );
}

/** The icon a bot shows: its saved choice, else "brain" for the Brain bot, else one picked from its id. */
export function avatarOf(s: { brain: string; icons?: Record<string, string> } | null | undefined, bot: { id: string; name: string }) {
  const saved = s?.icons?.[bot.id];
  if (!saved && s && bot.name.toLowerCase() === s.brain.toLowerCase()) return presetFor(bot.id, 'brain');
  return presetFor(bot.id, saved);
}
