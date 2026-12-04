import { z } from 'zod';
import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';
import { PROVIDERS, listModels } from '@/lib/ai/providers';
import { gatewaySettings, saveGatewaySettings } from '@/lib/ai/gateway';
import { costUsd } from '@/lib/cc/overview';
import { audit } from '@/lib/cc/audit';

export const dynamic = 'force-dynamic';
const PIDS = ['anthropic', 'openai', 'deepseek', 'gemini', 'xai', 'openrouter', 'meta'] as const;

/** Providers with live status and this month's use, the gateway rules, and the last fallback/limit events. */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  const month = new Date().toISOString().slice(0, 7);
  const [settings, events, providers] = await Promise.all([
    gatewaySettings(),
    db(p).collection('gateway_events').orderBy('at', 'desc').limit(30).get().then((r) => r.map((x) => x.data)).catch(() => []),
    Promise.all(PROVIDERS.map(async (pr) => {
      const [m, u] = await Promise.all([listModels(pr), db(p).collection('system_usage').doc(pr.id + '_' + month).get().catch(() => null)]);
      const models = Object.entries(((u?.data as { models?: Record<string, { calls: number; input: number; output: number; cache_read?: number; cache_write?: number }> } | undefined)?.models) ?? {});
      return {
        id: pr.id, name: pr.name, color: pr.color, configured: m.configured, error: m.error, models: m.models.slice(0, 300),
        calls: models.reduce((a, [, x]) => a + x.calls, 0), tokens: models.reduce((a, [, x]) => a + x.input + x.output, 0),
        usd: pr.id === 'anthropic' ? models.reduce((a, [n, x]) => a + costUsd(n, { input: x.input, output: x.output, cache_read: x.cache_read, cache_write: x.cache_write }), 0) : null,
        top: models.sort((a, b) => b[1].calls - a[1].calls).slice(0, 3).map(([n, x]) => ({ model: n, calls: x.calls })),
      };
    })),
  ]);
  return json({ month, settings, providers, events });
});

const Save = z.object({
  limits: z.record(z.enum(PIDS), z.number().int().min(0).max(1e11)).default({}),
  fallback: z.object({ on: z.boolean(), chain: z.array(z.object({ provider: z.enum(PIDS), model: z.string().min(1).max(200) })).max(6) }),
});

export const POST = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'write');
  needOwner(p);
  const s = Save.parse(await req.json());
  const limits = Object.fromEntries(Object.entries(s.limits).filter(([, v]) => v > 0));
  await saveGatewaySettings({ limits, fallback: s.fallback });
  await audit(p, 'Changed AI Gateway', 'fallback ' + (s.fallback.on ? 'on: ' + s.fallback.chain.map((c) => c.provider).join(' → ') : 'off'), Object.keys(limits).length ? 'limits: ' + Object.entries(limits).map(([k, v]) => k + ' ' + v).join(', ') : undefined);
  return json({ ok: true });
});
