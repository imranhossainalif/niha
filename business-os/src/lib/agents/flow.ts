// Multi-agent tasks ("team tasks"): ONE task, several agents, each on its own model/provider.
// A task is a list of steps; a step runs when every step it `needs` is done, so independent steps run in parallel
// (e.g. image maker + compliance reviewer both start after the script writer). Costly steps (video) can wait for the
// owner's approval. Outputs of earlier steps are handed to later ones. Runs in the worker (job `agent_flow`).
// Collection: agent_flows (business-scoped, so staff only see their business).
import { db, type Data } from '../db';
import type { Principal } from '../access';
import { SYSTEM } from '../access';
import { complete, generateImage, generateVideo, listModels, provider, type ProviderId } from '../ai/providers';
import { saveBuffer } from '../social/media';

export type StepKind = 'text' | 'image' | 'video' | 'review' | 'social_draft';
export type StepStatus = 'waiting' | 'running' | 'needs_approval' | 'done' | 'failed' | 'skipped';
export type Media = { id: string; url: string; mime: string };
export type FlowStep = {
  id: string; agent: string; role: string; kind: StepKind; provider: ProviderId | 'system'; model: string;
  instruction: string; needs: string[]; approval?: boolean; approved?: boolean;
  status: StepStatus; output?: { text?: string; media?: Media[] } | null; error?: string | null;
  started_at?: string | null; finished_at?: string | null; ms?: number | null; tokens?: { input: number; output: number } | null; progress?: string | null;
};
export type Flow = {
  title: string; business: string; goal: string; template: string;
  status: 'draft' | 'running' | 'waiting' | 'done' | 'failed';
  steps: FlowStep[]; created_at: string; updated_at: string; by: string;
};

const RULES: Record<string, string> = {
  kidscare: 'Kids Care BD is a certified homemade baby food brand in Bangladesh. NEVER make health, cure, immunity, weight-gain or growth claims. NEVER invent prices, discounts or offers. Speak to mothers warmly; customers are called "আপু". Customer-facing text is in Bangla script.',
};

/* ---------- picking models from the live lists (never hard-code a name that might not exist) ---------- */
async function pick(pid: ProviderId, prefer: RegExp[], kind: 'text' | 'image' | 'video' = 'text'): Promise<string> {
  const p = provider(pid);
  if (!p) return '';
  let models = (await listModels(p)).models;
  if (kind !== 'text' && (pid === 'gemini' || pid === 'xai' || pid === 'openai')) {
    // the chat list filters media models out; ask the provider's raw list once for image/video models
    models = await rawModels(pid);
  }
  for (const re of prefer) { const m = models.find((x) => re.test(x)); if (m) return m; }
  return models[0] ?? '';
}
const rawCache = new Map<string, { at: number; ids: string[] }>();
async function rawModels(pid: ProviderId): Promise<string[]> {
  const c = rawCache.get(pid);
  if (c && Date.now() - c.at < 600e3) return c.ids;
  const { cfg } = await import('../config');
  const p = provider(pid)!;
  const key = await cfg(p.key);
  if (!key) return [];
  const url = pid === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200' : p.base + '/models';
  const r = await fetch(url, { headers: pid === 'gemini' ? { 'x-goog-api-key': key } : { authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(10000) }).catch(() => null);
  const j = (await r?.json().catch(() => ({}))) as { data?: { id: string }[]; models?: { name: string }[] } | undefined;
  const ids = [...(j?.data ?? []).map((m) => m.id), ...(j?.models ?? []).map((m) => m.name.replace(/^models\//, ''))];
  rawCache.set(pid, { at: Date.now(), ids });
  return ids;
}

/* ---------- templates ---------- */
export const TEMPLATES = [
  { id: 'social_post', name: 'Social post (5 agent)', blurb: 'Strategy → script + caption → image + compliance check (eksathe) → video → social draft' },
] as const;

export async function newFlow(p: Principal, input: { template: string; business: string; goal: string; title?: string }) {
  if (input.template !== 'social_post') throw Object.assign(new Error('Template nai'), { status: 400, code: 'bad_request' });
  const [claude, gpt, banana, grokVideo, deepseek] = await Promise.all([
    pick('anthropic', [/^claude-sonnet-5-5$/, /^claude-sonnet/, /^claude-/]),
    // ChatGPT through OpenRouter and images through Grok: the direct OpenAI account has no API credit and the Gemini key's free
    // tier has no image quota (Dec 2026). Switch back per step with "Model bodlao" once those are topped up.
    pick('openrouter', [/^openai\/gpt-5\.4-mini$/, /^openai\/gpt-5-mini$/, /^openai\/gpt-4\.1-mini$/, /^openai\//]),
    pick('xai', [/^grok-imagine-image$/, /imagine-image/, /image/], 'image'),
    pick('xai', [/^grok-imagine-video-1\.5-lite$/, /^grok-imagine-video-1\.5$/, /^grok-imagine-video$/, /imagine-video/], 'video'),
    pick('deepseek', [/^deepseek-flash$/, /chat/, /./]),
  ]);
  const step = (s: Omit<FlowStep, 'status'>): FlowStep => ({ ...s, status: 'waiting', output: null, error: null });
  const steps: FlowStep[] = [
    step({ id: 'strategy', agent: 'Strategist', role: 'Angle, audience, hook', kind: 'text', provider: 'anthropic', model: claude, needs: [],
      instruction: 'Plan this post: who exactly it is for, the single main message, 3 hook options (Bangla), the best format (Reel / carousel / photo) and why. Short bullet points.' }),
    step({ id: 'script', agent: 'Script writer', role: 'Caption + reel script', kind: 'text', provider: 'openrouter', model: gpt, needs: ['strategy'],
      instruction: 'Using the plan, write: 1) CAPTION: the Facebook/Instagram caption in Bangla (short paragraphs, 3-5 hashtags). 2) REEL SCRIPT: a 15-second reel, scene by scene. 3) IMAGE PROMPT: one English prompt for a photo-realistic square image (no text in the image, no logos). 4) VIDEO PROMPT: one English prompt for a 6-second vertical clip that animates that image. Use exactly these four headings.' }),
    step({ id: 'image', agent: 'Image maker', role: 'Post er chobi', kind: 'image', provider: 'xai', model: banana, needs: ['script'],
      instruction: 'Make the image from the IMAGE PROMPT. Warm, natural light, Bangladeshi home kitchen, a mother feeding her baby; clean and trustworthy.' }),
    step({ id: 'review', agent: 'Compliance checker', role: 'Rules o bhul check', kind: 'review', provider: 'deepseek', model: deepseek, needs: ['script'],
      instruction: 'Check the CAPTION against the brand rules. Answer: VERDICT: PASS or FIX, then the list of problems, then FINAL CAPTION: the corrected Bangla caption (unchanged if PASS).' }),
    step({ id: 'video', agent: 'Video maker', role: '6 sec reel clip', kind: 'video', provider: 'xai', model: grokVideo, needs: ['script', 'image'], approval: true,
      instruction: 'Animate the image with the VIDEO PROMPT: gentle, slow camera movement, vertical 9:16, 6 seconds.' }),
    step({ id: 'draft', agent: 'Publisher', role: 'Social draft banano', kind: 'social_draft', provider: 'system', model: '—', needs: ['review', 'image'],
      instruction: 'Create a DRAFT post in Social Media with the final caption and the image (nothing is published).' }),
  ];
  const now = new Date().toISOString();
  const flow: Flow = { title: input.title || 'Notun post', business: input.business, goal: input.goal, template: input.template, status: 'draft', steps, created_at: now, updated_at: now, by: p.kind === 'user' ? p.email : 'system' };
  const ref = await db(p).collection('agent_flows').add(flow as unknown as Data);
  return { id: ref.id, ...flow };
}

/* ---------- running ---------- */
export const section = (text: string, name: string) => {
  const m = text.match(new RegExp('(?:^|\\n)[#*\\s\\d.)]*' + name + '[*:\\s]*\\n?([\\s\\S]*?)(?=\\n[#*\\s\\d.)]*(?:CAPTION|REEL SCRIPT|IMAGE PROMPT|VIDEO PROMPT|VERDICT|FINAL CAPTION)\\b|$)', 'i'));
  return m ? m[1].replace(/^[*\s]+|[*\s]+$/g, '').trim() : '';
};
const ctx = (f: Flow, s: FlowStep) => s.needs.map((id) => f.steps.find((x) => x.id === id)).filter(Boolean).map((x) => `### ${x!.agent} (${x!.provider}/${x!.model})\n${x!.output?.text || ''}${x!.output?.media?.length ? '\n[media: ' + x!.output.media.map((m) => m.mime).join(', ') + ']' : ''}`).join('\n\n');

async function runStep(f: Flow, s: FlowStep, onProgress: (t: string) => void): Promise<Partial<FlowStep>> {
  const rules = RULES[f.business] ?? '';
  const before = ctx(f, s);
  if (s.kind === 'text' || s.kind === 'review') {
    const r = await complete(s.provider, s.model, [
      { role: 'system', content: `You are the ${s.agent} in a small AI team. Several agents on different models work on ONE task together; do only your part, clearly. ${rules}` },
      { role: 'user', content: `TASK: ${f.title}\nGOAL: ${f.goal}\n\n${before ? 'WORK FROM EARLIER AGENTS:\n' + before + '\n\n' : ''}YOUR PART: ${s.instruction}` },
    ], { maxTokens: 3000 });
    return { output: { text: r.text.trim() }, tokens: { input: r.input, output: r.output } };
  }
  if (s.kind === 'image') {
    const script = f.steps.find((x) => x.id === s.needs[0])?.output?.text || '';
    const prompt = (section(script, 'IMAGE PROMPT') || f.goal) + '\n\nStyle: ' + s.instruction + ' No text, letters or logos in the image.';
    const img = await generateImage(s.provider, s.model, prompt, { aspect: '1:1' });
    const m = await saveBuffer(img.data, img.mime);
    return { output: { text: 'Prompt: ' + prompt, media: [{ id: m.id, url: m.url, mime: m.mime }] } };
  }
  if (s.kind === 'video') {
    const script = f.steps.find((x) => x.id === 'script')?.output?.text || '';
    const image = f.steps.find((x) => x.kind === 'image')?.output?.media?.[0];
    const prompt = (section(script, 'VIDEO PROMPT') || f.goal) + '\n' + s.instruction;
    const v = await generateVideo(s.provider, s.model, prompt, { imageUrl: image?.url, duration: 6, aspect: '9:16', resolution: '720p', onWait: (st) => onProgress('Grok video: ' + st) });
    const m = await saveBuffer(v.data, v.mime);
    return { output: { text: 'Prompt: ' + prompt, media: [{ id: m.id, url: m.url, mime: m.mime }] } };
  }
  if (s.kind === 'social_draft') {
    const review = f.steps.find((x) => x.kind === 'review')?.output?.text || '';
    const script = f.steps.find((x) => x.id === 'script')?.output?.text || '';
    const caption = section(review, 'FINAL CAPTION') || section(script, 'CAPTION') || script;
    const media = f.steps.filter((x) => x.kind === 'image' || x.kind === 'video').flatMap((x) => x.output?.media ?? []);
    const ref = await db(SYSTEM).collection('social_posts').add({ business: f.business, status: 'draft', text: caption, media, targets: [], labels: ['AI team'], created_by: 'agent-team', content_type: 'ai_team' } as unknown as Data);
    return { output: { text: `Draft toiri hoyeche (Social Media → Drafts). Caption:\n\n${caption}`, media } , error: null, progress: ref.id };
  }
  throw new Error('Ei step chalano jay na');
}

/** Run every step that is ready, in parallel, until nothing more can run. Safe to call again. */
export async function runFlow(id: string, p: Principal = SYSTEM) {
  const ref = db(p).collection('agent_flows').doc(id);
  const load = async () => { const s = await ref.get(); if (!s) throw Object.assign(new Error('Task nai'), { status: 404, code: 'not_found' }); return s.data as unknown as Flow; };
  let f = await load();
  // a step still 'running' at the start of a run was cut off (worker restart): mark it so the owner can retry
  if (f.steps.some((s) => s.status === 'running')) {
    for (const s of f.steps) if (s.status === 'running') Object.assign(s, { status: 'failed', error: 'Majhpothe theme geche (server restart) — Retry chapun', finished_at: new Date().toISOString() });
    await ref.set(f as unknown as Data);
  }
  // serialize every write of this run (parallel steps finish at different times)
  let chain: Promise<unknown> = Promise.resolve();
  const save = (mut: (x: Flow) => void) => (chain = chain.then(async () => { const cur = await load(); mut(cur); cur.updated_at = new Date().toISOString(); await ref.set(cur as unknown as Data); f = cur; }));
  for (let round = 0; round < 20; round++) {
    const done = new Set(f.steps.filter((s) => s.status === 'done' || s.status === 'skipped').map((s) => s.id));
    const ready = f.steps.filter((s) => s.status === 'waiting' && s.needs.every((n) => done.has(n)));
    const gated = ready.filter((s) => s.approval && !s.approved);
    const go = ready.filter((s) => !s.approval || s.approved);
    if (gated.length) await save((x) => { for (const s of x.steps) if (gated.some((g) => g.id === s.id)) s.status = 'needs_approval'; });
    if (!go.length) break;
    const t0 = new Date().toISOString();
    await save((x) => { x.status = 'running'; for (const s of x.steps) if (go.some((g) => g.id === s.id)) { s.status = 'running'; s.started_at = t0; s.error = null; s.progress = null; } });
    await Promise.all(go.map(async (s) => {
      const start = Date.now();
      let lastProg = 0;
      try {
        const out = await runStep(f, s, (t) => { if (Date.now() - lastProg > 20000) { lastProg = Date.now(); void save((x) => { const y = x.steps.find((k) => k.id === s.id); if (y) y.progress = t; }); } });
        await save((x) => { const y = x.steps.find((k) => k.id === s.id)!; Object.assign(y, out, { status: 'done', finished_at: new Date().toISOString(), ms: Date.now() - start }); });
      } catch (e) {
        await save((x) => { const y = x.steps.find((k) => k.id === s.id)!; Object.assign(y, { status: 'failed', error: String((e as Error).message || e).slice(0, 500), finished_at: new Date().toISOString(), ms: Date.now() - start }); });
      }
    }));
    await chain;
  }
  await chain;
  await save((x) => {
    const st = x.steps.map((s) => s.status);
    x.status = st.every((s) => s === 'done' || s === 'skipped') ? 'done' : st.includes('needs_approval') ? 'waiting' : st.includes('failed') ? 'failed' : st.includes('running') ? 'running' : 'waiting';
  });
  await chain;
  return { status: f.status, steps: f.steps.map((s) => ({ id: s.id, status: s.status })) };
}

/** Owner actions on one step: approve (then run), retry, skip, or switch its model. */
export async function stepAction(p: Principal, id: string, a: { action: 'approve' | 'retry' | 'skip' | 'model'; step: string; provider?: ProviderId; model?: string }) {
  const ref = db(p).collection('agent_flows').doc(id);
  const snap = await ref.get();
  if (!snap) throw Object.assign(new Error('Task nai'), { status: 404, code: 'not_found' });
  const f = snap.data as unknown as Flow;
  const s = f.steps.find((x) => x.id === a.step);
  if (!s) throw Object.assign(new Error('Step nai'), { status: 404, code: 'not_found' });
  if (s.status === 'running') throw Object.assign(new Error('Step ta ekhon cholche'), { status: 409, code: 'conflict' });
  if (a.action === 'approve') { s.approved = true; s.status = 'waiting'; }
  if (a.action === 'retry') { s.status = 'waiting'; s.error = null; s.output = null; for (const d of f.steps) if (d.needs.includes(s.id) && d.status !== 'running') { d.status = 'waiting'; d.output = null; d.error = null; } }
  if (a.action === 'skip') { s.status = 'skipped'; }
  if (a.action === 'model') { if (!a.provider || !a.model) throw Object.assign(new Error('provider o model dao'), { status: 400, code: 'bad_request' }); s.provider = a.provider; s.model = a.model; if (s.status === 'failed') s.status = 'waiting'; }
  f.updated_at = new Date().toISOString();
  await ref.set(f as unknown as Data, { expectedVersion: snap.version });
  return f;
}
