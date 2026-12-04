// AI Gateway settings and log. complete() (agents, Team tasks) checks the monthly token limit per provider and, when a
// provider fails with a retryable error (no credit, rate limit, outage, no key), tries the fallback chain in order.
// Universal Chat is not routed: there the owner picks the model by hand.
import { db } from '../db';
import { SYSTEM } from '../access';

export type GwProvider = 'anthropic' | 'openai' | 'deepseek' | 'gemini' | 'xai' | 'openrouter' | 'meta';
export type GatewaySettings = { limits: Partial<Record<GwProvider, number>>; fallback: { on: boolean; chain: { provider: GwProvider; model: string }[] } };
const DEFAULTS: GatewaySettings = { limits: {}, fallback: { on: false, chain: [] } };

let cache: { at: number; s: GatewaySettings } | null = null;
export async function gatewaySettings(): Promise<GatewaySettings> {
  if (cache && Date.now() - cache.at < 30e3) return cache.s;
  const d = (await db(SYSTEM).collection('gateway_settings').doc('main').get().catch(() => null))?.data as Partial<GatewaySettings> | undefined;
  const s: GatewaySettings = { limits: d?.limits ?? {}, fallback: { on: !!d?.fallback?.on, chain: d?.fallback?.chain ?? [] } };
  cache = { at: Date.now(), s };
  return s;
}
export async function saveGatewaySettings(s: GatewaySettings) {
  await db(SYSTEM).collection('gateway_settings').doc('main').set({ ...DEFAULTS, ...s, updated_at: new Date().toISOString() });
  cache = null;
}

/** Tokens (in + out) used this month by one provider, from the usage counters. */
export async function usedTokens(pid: string, month = new Date().toISOString().slice(0, 7)) {
  const d = (await db(SYSTEM).collection('system_usage').doc(pid + '_' + month).get().catch(() => null))?.data as { models?: Record<string, { input: number; output: number; calls: number }> } | undefined;
  return Object.values(d?.models ?? {}).reduce((a, m) => a + (m.input || 0) + (m.output || 0), 0);
}
export async function overLimit(pid: string) {
  const lim = (await gatewaySettings()).limits[pid as GwProvider];
  return !!lim && (await usedTokens(pid)) >= lim;
}

export async function logGateway(ev: { kind: 'fallback' | 'limit' | 'failed'; from: string; to?: string; reason: string }) {
  await db(SYSTEM).collection('gateway_events').add({ ...ev, reason: ev.reason.slice(0, 300), at: new Date().toISOString() }).catch(() => {});
}

/** No credit, rate limit, provider outage, timeout, network or missing key: worth trying the next provider. */
export function retryable(e: unknown) {
  const err = e as { status?: number; name?: string; message?: string };
  if (err?.status && [401, 402, 403, 404, 408, 409, 429, 500, 502, 503, 504, 529].includes(err.status)) return true;
  return /key nei|fetch failed|timeout|timed out|ECONN|socket|overloaded|quota|credit|limit/i.test(String(err?.name) + ' ' + String(err?.message));
}
