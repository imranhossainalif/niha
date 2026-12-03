// Direct model access for Universal Chat: OpenAI, DeepSeek, Gemini, xAI, OpenRouter (all OpenAI-compatible) and Anthropic.
// Keys come from Admin → Integrations (cfg). Model lists are read live from each provider, so names are never guessed.
// Every stream is turned into OpenAI-style SSE ("data: {choices:[{delta:{content}}]}") for the browser.
import { cfg, type ConfigKey } from '../config';
import { recordUsage } from '../aiUsage';
import { db } from '../db';

export type ProviderId = 'anthropic' | 'openai' | 'deepseek' | 'gemini' | 'xai' | 'openrouter';
type Provider = { id: ProviderId; name: string; key: ConfigKey; base: string; kind: 'openai' | 'anthropic'; color: string; filter: (id: string) => boolean };

export const PROVIDERS: Provider[] = [
  { id: 'anthropic', name: 'Claude', key: 'ANTHROPIC_API_KEY', base: 'https://api.anthropic.com/v1', kind: 'anthropic', color: '#d97757', filter: (m) => /^claude-/.test(m) },
  { id: 'openai', name: 'ChatGPT', key: 'OPENAI_API_KEY', base: 'https://api.openai.com/v1', kind: 'openai', color: '#10a37f',
    filter: (m) => /^(gpt-|o\d|chatgpt-)/.test(m) && !/(audio|realtime|transcribe|tts|image|search|embedding|moderation|instruct)/.test(m) },
  { id: 'deepseek', name: 'DeepSeek', key: 'DEEPSEEK_API_KEY', base: 'https://api.deepseek.com/v1', kind: 'openai', color: '#4d6bfe', filter: () => true },
  { id: 'gemini', name: 'Gemini', key: 'GEMINI_API_KEY', base: 'https://generativelanguage.googleapis.com/v1beta/openai', kind: 'openai', color: '#4285f4',
    filter: (m) => /gemini/.test(m) && !/(embedding|image|tts|audio|live|aqa)/.test(m) },
  { id: 'xai', name: 'Grok', key: 'XAI_API_KEY', base: 'https://api.x.ai/v1', kind: 'openai', color: '#1c1d1b', filter: (m) => /grok/.test(m) && !/(image|vision-beta)/.test(m) },
  { id: 'openrouter', name: 'OpenRouter', key: 'OPENROUTER_API_KEY', base: 'https://openrouter.ai/api/v1', kind: 'openai', color: '#6467f2', filter: () => true },
];
export const provider = (id: string) => PROVIDERS.find((p) => p.id === id);

function headers(p: Provider, key: string): Record<string, string> {
  if (p.kind === 'anthropic') return { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
  return { authorization: 'Bearer ' + key, 'content-type': 'application/json', ...(p.id === 'openrouter' ? { 'HTTP-Referer': 'https://os.easyfounder.si', 'X-Title': 'EasyFounder' } : {}) };
}

const cache = new Map<string, { at: number; models: string[]; error: string | null }>();
/** Live model ids for one provider (10 min cache). */
export async function listModels(p: Provider): Promise<{ configured: boolean; models: string[]; error: string | null }> {
  const key = await cfg(p.key);
  if (!key) return { configured: false, models: [], error: null };
  const c = cache.get(p.id + key.slice(-6));
  if (c && Date.now() - c.at < 600e3) return { configured: true, models: c.models, error: c.error };
  let models: string[] = [], error: string | null = null;
  try {
    const r = await fetch(p.base + '/models' + (p.kind === 'anthropic' ? '?limit=100' : ''), { headers: headers(p, key), signal: AbortSignal.timeout(10000), cache: 'no-store' });
    const j = (await r.json().catch(() => ({}))) as { data?: { id: string }[]; error?: { message?: string } | string };
    if (!r.ok) error = (typeof j.error === 'string' ? j.error : j.error?.message) || 'HTTP ' + r.status;
    models = (j.data ?? []).map((m) => m.id.replace(/^models\//, '')).filter(p.filter);
    if (p.id !== 'openrouter') models.sort((a, b) => b.localeCompare(a));
  } catch (e) { error = String((e as Error).message); }
  cache.set(p.id + key.slice(-6), { at: Date.now(), models, error });
  return { configured: true, models, error };
}

export type ChatMsg = { role: 'user' | 'assistant' | 'system'; content: string };
const enc = new TextEncoder();
const sse = (o: unknown) => enc.encode('data: ' + JSON.stringify(o) + '\n\n');

async function recordOther(provider: string, model: string, u: { prompt_tokens?: number; completion_tokens?: number } | null) {
  const ref = db().collection('system_usage').doc(provider + '_' + new Date().toISOString().slice(0, 7));
  for (let i = 0; i < 4; i++) {
    const cur = await ref.get();
    const d = (cur?.data ?? { month: new Date().toISOString().slice(0, 7), models: {} }) as { month: string; models: Record<string, Record<string, number>> };
    const m = (d.models[model] ??= { calls: 0, input: 0, output: 0, cache_read: 0, cache_write: 0 });
    m.calls += 1; m.input += u?.prompt_tokens || 0; m.output += u?.completion_tokens || 0;
    try { await ref.set({ ...d, updated: new Date().toISOString() }, { expectedVersion: cur?.version ?? 0 }); return; } catch { /* retry */ }
  }
}

/** Stream one reply. Returns a ReadableStream of OpenAI-style SSE. */
export async function chatStream(pid: string, model: string, messages: ChatMsg[], signal?: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  const p = provider(pid);
  if (!p) throw Object.assign(new Error('Unknown provider'), { status: 400, code: 'bad_request' });
  const key = await cfg(p.key);
  if (!key) throw Object.assign(new Error(p.name + ' key nei — Admin → Integrations → "AI models" e boshan.'), { status: 400, code: 'not_configured' });
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const convo = messages.filter((m) => m.role !== 'system');

  if (p.kind === 'anthropic') {
    const r = await fetch(p.base + '/messages', {
      method: 'POST', headers: headers(p, key), signal,
      body: JSON.stringify({ model, max_tokens: 8000, stream: true, ...(system ? { system } : {}), messages: convo }),
    });
    if (!r.ok || !r.body) throw Object.assign(new Error('Claude ' + r.status + ': ' + (await r.text()).slice(0, 300)), { status: 502, code: 'provider_error' });
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    const usage: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number } = {};
    return new ReadableStream({
      async pull(ctl) {
        const { value, done } = await reader.read();
        if (done) { recordUsage(model, usage).catch(() => {}); ctl.enqueue(enc.encode('data: [DONE]\n\n')); ctl.close(); return; }
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          try {
            const e = JSON.parse(line.slice(5));
            if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') ctl.enqueue(sse({ choices: [{ delta: { content: e.delta.text } }] }));
            if (e.type === 'message_start') Object.assign(usage, e.message?.usage ?? {});
            if (e.type === 'message_delta' && e.usage) usage.output_tokens = e.usage.output_tokens;
            if (e.type === 'error') ctl.enqueue(sse({ error: { message: e.error?.message || 'Claude error' } }));
          } catch { /* partial line */ }
        }
      },
      cancel() { reader.cancel().catch(() => {}); },
    });
  }

  const body: Record<string, unknown> = { model, stream: true, messages: system ? [{ role: 'system', content: system }, ...convo] : convo };
  if (p.id === 'openai' || p.id === 'deepseek' || p.id === 'openrouter') body.stream_options = { include_usage: true };
  const r = await fetch(p.base + '/chat/completions', { method: 'POST', headers: headers(p, key), body: JSON.stringify(body), signal });
  if (!r.ok || !r.body) throw Object.assign(new Error(p.name + ' ' + r.status + ': ' + (await r.text()).slice(0, 300)), { status: 502, code: 'provider_error' });
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let usage: { prompt_tokens?: number; completion_tokens?: number } | null = null;
  return new ReadableStream({
    async pull(ctl) {
      const { value, done } = await reader.read();
      if (done) { recordOther(p.id, model, usage).catch(() => {}); ctl.enqueue(enc.encode('data: [DONE]\n\n')); ctl.close(); return; }
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:') || line === 'data: [DONE]') continue;
        try {
          const j = JSON.parse(line.slice(5));
          if (j.usage) usage = j.usage;
          const t = j.choices?.[0]?.delta?.content;
          if (t) ctl.enqueue(sse({ choices: [{ delta: { content: t } }] }));
          if (j.error) ctl.enqueue(sse({ error: { message: j.error.message || 'provider error' } }));
        } catch { /* partial */ }
      }
    },
    cancel() { reader.cancel().catch(() => {}); },
  });
}
