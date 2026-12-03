// Bot icons in the browser: an <img> of /api/bots/avatar/<key>.svg — the "Bean family" (src/lib/bots/bean.ts).
import { BEAN_COLORS, BEAN_PROPS, BEAN_TOPS, beanKey, defaultBean, parseBean, type Bean } from '@/lib/bots/bean';

export { BEAN_COLORS, BEAN_PROPS, BEAN_TOPS, beanKey, type Bean };
export const iconUrl = (b: Bean) => `/api/bots/avatar/${encodeURIComponent(beanKey(b))}.svg`;

/** A bot's icon: its saved choice, else one made from its name (the Brain bot gets the crown). */
export function avatarOf(s: { brain: string; icons?: Record<string, string> } | null | undefined, bot: { id: string; name: string }): Bean {
  return parseBean(s?.icons?.[bot.id]) ?? defaultBean(bot.name || bot.id, !!s && bot.name.toLowerCase() === s.brain.toLowerCase());
}

export function BotAvatar({ icon, size = 40, title }: { icon: Bean; size?: number; title?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={iconUrl(icon)} width={size} height={size} alt={title ?? ''} loading="lazy" style={{ width: size, height: size, flex: 'none', display: 'block' }} />;
}
