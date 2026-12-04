// Direct model access for Universal Chat: OpenAI, DeepSeek, Gemini, xAI, OpenRouter (all OpenAI-compatible) and Anthropic.
// Keys come from Admin → Integrations (cfg). Model lists are read live from each provider, so names are never guessed.
// Every stream is turned into OpenAI-style SSE ("data: {choices:[{delta:{content}}]}") for the browser.
import { cfg, type ConfigKey } from '../config';
import { recordUsage } from '../aiUsage';
import { db } from '../db';
import { gatewaySettings, logGateway, overLimit, retryable } from './gateway';

export type ProviderId = 'anthropic' | 'openai' | 'deepseek' | 'gemini' | 'xai' | 'openrouter' | 'meta';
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
  // Meta Model API (Muse Spark), OpenAI-compatible: dev.meta.ai → API key
  { id: 'meta', name: 'Muse (Meta)', key: 'META_MODEL_API_KEY', base: 'https://api.meta.ai/v1', kind: 'openai', color: '#0866FF', filter: (m) => /muse/i.test(m) && !/(voice|transcribe|image|embed)/i.test(m) },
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
            if (e.type === 'content_block_delta' && e.delta?.type === 'thinking_delta') ctl.enqueue(sse({ choices: [{ delta: { reasoning: e.delta.thinking } }] }));
            if (e.type === 'message_start') Object.assign(usage, e.message?.usage ?? {});
            if (e.type === 'message_delta' && e.usage) usage.output_tokens = e.usage.output_tokens;
            if (e.type === 'error') ctl.enqueue(sse({ error: { message: e.error?.message || 'Claude error' } }));
            if (e.type === 'message_stop') { ctl.enqueue(enc.encode('data: [DONE]\n\n')); try { ctl.close(); } catch { /* closed */ } return; }
          } catch { /* partial line */ }
        }
      },
      cancel() { reader.cancel().catch(() => {}); },
    });
  }

  const body: Record<string, unknown> = { model, stream: true, messages: system ? [{ role: 'system', content: system }, ...convo] : convo };
  if (p.id === 'openai' || p.id === 'deepseek' || p.id === 'openrouter') body.stream_options = { include_usage: true };
  // OpenRouter reserves credit for the model's whole output limit (e.g. 131k for Ergo) unless we cap it.
  if (p.id === 'openrouter') body.max_tokens = 8000;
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
        if (!line.startsWith('data:')) continue;
        // The provider says it is finished — close now. Some providers keep the HTTP connection open
        // after [DONE], and then the chat would stay "Likhche…" for ever.
        if (line === 'data: [DONE]') { ctl.enqueue(enc.encode('data: [DONE]\n\n')); try { ctl.close(); } catch { /* already closed */ } return; }
        try {
          const j = JSON.parse(line.slice(5));
          if (j.usage) usage = j.usage;
          const d = j.choices?.[0]?.delta as { content?: string; reasoning?: string; reasoning_content?: string } | undefined;
          if (d?.content) ctl.enqueue(sse({ choices: [{ delta: { content: d.content } }] }));
          // Reasoning models (Ergo always reasons, DeepSeek/Grok too) send thinking first. Forward it as
          // "reasoning" so the UI can show that work is happening; the answer itself only carries content.
          const rsn = d?.reasoning ?? d?.reasoning_content;
          if (rsn) ctl.enqueue(sse({ choices: [{ delta: { reasoning: rsn } }] }));
          // finish_reason is the real end of the answer: OpenRouter sends it and then keeps the socket
          // open without a [DONE], which would leave the chat "Likhche…" for ever.
          if (j.choices?.[0]?.finish_reason) { ctl.enqueue(enc.encode('data: [DONE]\n\n')); try { ctl.close(); } catch { /* closed */ } return; }
          if (j.error) ctl.enqueue(sse({ error: { message: j.error.message || 'provider error' } }));
        } catch { /* partial */ }
      }
    },
    cancel() { reader.cancel().catch(() => {}); },
  });
}

/** One full reply (no stream) — for agents working in the background. Goes through the AI Gateway rules:
 *  monthly token limit per provider, then the fallback chain on a retryable error (see gateway.ts). `via` is set when another model answered. */
export async function complete(pid: string, model: string, messages: ChatMsg[], opts: { maxTokens?: number; signal?: AbortSignal } = {}): Promise<{ text: string; input: number; output: number; via?: string }> {
  const gw = await gatewaySettings();
  let first: unknown;
  if (await overLimit(pid)) {
    first = Object.assign(new Error((provider(pid)?.name ?? pid) + ' er ei mash er token limit shesh (AI Gateway)'), { status: 429 });
    await logGateway({ kind: 'limit', from: pid + '/' + model, reason: 'monthly token limit' });
  } else {
    try { return await completeOnce(pid, model, messages, opts); } catch (e) { first = e; }
  }
  if (!gw.fallback.on || !retryable(first)) throw first;
  for (const c of gw.fallback.chain) {
    if (c.provider === pid || (await overLimit(c.provider))) continue;
    try {
      const r = await completeOnce(c.provider, c.model, messages, opts);
      await logGateway({ kind: 'fallback', from: pid + '/' + model, to: c.provider + '/' + c.model, reason: String((first as Error)?.message || first) });
      return { ...r, via: c.provider + '/' + c.model };
    } catch { /* try the next one */ }
  }
  await logGateway({ kind: 'failed', from: pid + '/' + model, reason: String((first as Error)?.message || first) });
  throw first;
}

async function completeOnce(pid: string, model: string, messages: ChatMsg[], opts: { maxTokens?: number; signal?: AbortSignal } = {}): Promise<{ text: string; input: number; output: number }> {
  const p = provider(pid);
  if (!p) throw new Error('Unknown provider ' + pid);
  const key = await cfg(p.key);
  if (!key) throw new Error(p.name + ' key nei — Admin → Integrations → "AI models" e boshan.');
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const convo = messages.filter((m) => m.role !== 'system');
  const signal = opts.signal ?? AbortSignal.timeout(180000);
  if (p.kind === 'anthropic') {
    const r = await fetch(p.base + '/messages', { method: 'POST', headers: headers(p, key), signal, body: JSON.stringify({ model, max_tokens: opts.maxTokens ?? 4000, ...(system ? { system } : {}), messages: convo }) });
    const j = (await r.json().catch(() => ({}))) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number }; error?: { message?: string } };
    if (!r.ok) throw Object.assign(new Error('Claude ' + r.status + ': ' + (j.error?.message || '').slice(0, 300)), { status: r.status });
    recordUsage(model, j.usage).catch(() => {});
    return { text: (j.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join(''), input: j.usage?.input_tokens ?? 0, output: j.usage?.output_tokens ?? 0 };
  }
  const r = await fetch(p.base + '/chat/completions', { method: 'POST', headers: headers(p, key), signal, body: JSON.stringify({ model, messages: system ? [{ role: 'system', content: system }, ...convo] : convo, ...(p.id === 'openai' ? { max_completion_tokens: opts.maxTokens ?? 4000 } : { max_tokens: opts.maxTokens ?? 4000 }) }) });
  const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: { message?: string } | string };
  if (!r.ok) throw Object.assign(new Error(p.name + ' ' + r.status + ': ' + String(typeof j.error === 'string' ? j.error : j.error?.message || '').slice(0, 300)), { status: r.status });
  recordOther(p.id, model, j.usage ?? null).catch(() => {});
  return { text: j.choices?.[0]?.message?.content ?? '', input: j.usage?.prompt_tokens ?? 0, output: j.usage?.completion_tokens ?? 0 };
}

/** Text → one image. Gemini (Nano Banana, generateContent) or an OpenAI-style /images/generations (OpenAI, xAI). */
export async function generateImage(pid: string, model: string, prompt: string, opts: { aspect?: string } = {}): Promise<{ data: Buffer; mime: string; note?: string }> {
  const p = provider(pid);
  if (!p) throw new Error('Unknown provider ' + pid);
  const key = await cfg(p.key);
  if (!key) throw new Error(p.name + ' key nei — Admin → Integrations → "AI models" e boshan.');
  if (p.id === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(180000),
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], ...(opts.aspect ? { imageConfig: { aspectRatio: opts.aspect } } : {}) } }),
    });
    const j = (await r.json().catch(() => ({}))) as { candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType: string; data: string } }[] } }[]; error?: { message?: string }; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } };
    if (!r.ok) throw new Error('Gemini ' + r.status + ': ' + (j.error?.message || '').slice(0, 300));
    const parts = j.candidates?.[0]?.content?.parts ?? [];
    const img = parts.find((x) => x.inlineData?.data);
    if (!img?.inlineData) throw new Error('Gemini chobi dey nai' + (parts.find((x) => x.text)?.text ? ': ' + parts.find((x) => x.text)!.text!.slice(0, 200) : ''));
    recordOther('gemini', model, { prompt_tokens: j.usageMetadata?.promptTokenCount, completion_tokens: j.usageMetadata?.candidatesTokenCount }).catch(() => {});
    return { data: Buffer.from(img.inlineData.data, 'base64'), mime: img.inlineData.mimeType || 'image/png', note: parts.find((x) => x.text)?.text };
  }
  const r = await fetch(p.base + '/images/generations', { method: 'POST', headers: headers(p, key), signal: AbortSignal.timeout(180000), body: JSON.stringify({ model, prompt, n: 1, ...(p.id === 'openai' ? {} : { response_format: 'b64_json' }) }) });
  const j = (await r.json().catch(() => ({}))) as { data?: { b64_json?: string; url?: string }[]; error?: { message?: string } };
  if (!r.ok) throw new Error(p.name + ' ' + r.status + ': ' + (j.error?.message || '').slice(0, 300));
  const d = j.data?.[0];
  if (d?.b64_json) return { data: Buffer.from(d.b64_json, 'base64'), mime: 'image/png' };
  if (d?.url) { const f = await fetch(d.url); return { data: Buffer.from(await f.arrayBuffer()), mime: f.headers.get('content-type') || 'image/png' }; }
  throw new Error(p.name + ' chobi dey nai');
}

/** Text (+ optional first-frame image URL) → video. xAI Grok Imagine: start, then poll until done (max ~12 min). */
export async function generateVideo(pid: string, model: string, prompt: string, opts: { imageUrl?: string; duration?: number; aspect?: string; resolution?: string; onWait?: (s: string) => void } = {}): Promise<{ data: Buffer; mime: string; seconds?: number }> {
  const p = provider(pid);
  if (!p || p.id !== 'xai') throw new Error('Video ekhon Grok (xAI) diye hoy — video step e Grok model bachai korun');
  const key = await cfg(p.key);
  if (!key) throw new Error('xAI key nei — Admin → Integrations → "AI models" e boshan.');
  const r = await fetch(p.base + '/videos/generations', { method: 'POST', headers: headers(p, key), signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ model, prompt, duration: opts.duration ?? 6, aspect_ratio: opts.aspect ?? '9:16', resolution: opts.resolution ?? '720p', ...(opts.imageUrl ? { image: { url: opts.imageUrl } } : {}) }) });
  const j = (await r.json().catch(() => ({}))) as { request_id?: string; error?: { message?: string } | string };
  if (!r.ok || !j.request_id) throw new Error('Grok video ' + r.status + ': ' + String(typeof j.error === 'string' ? j.error : j.error?.message || '').slice(0, 300));
  for (let i = 0; i < 145; i++) {
    await new Promise((res) => setTimeout(res, 5000));
    const s = await fetch(p.base + '/videos/' + j.request_id, { headers: headers(p, key), signal: AbortSignal.timeout(30000) }).then((x) => x.json()).catch(() => null) as { status?: string; video?: { url?: string; duration?: number; respect_moderation?: boolean }; error?: { message?: string } | string } | null;
    if (!s) continue;
    opts.onWait?.(s.status || 'pending');
    if (s.status === 'done') {
      if (!s.video?.url) throw new Error('Video moderation e atke geche (respect_moderation=false) — prompt bodlan');
      const f = await fetch(s.video.url, { signal: AbortSignal.timeout(120000) });
      recordOther('xai', model, null).catch(() => {});
      return { data: Buffer.from(await f.arrayBuffer()), mime: 'video/mp4', seconds: s.video.duration };
    }
    if (s.status === 'failed' || s.status === 'expired') throw new Error('Grok video ' + s.status + (s.error ? ': ' + String(typeof s.error === 'string' ? s.error : s.error.message).slice(0, 200) : ''));
  }
  throw new Error('Video 12 minute e toiri hoy nai — abar chesta korun');
}
