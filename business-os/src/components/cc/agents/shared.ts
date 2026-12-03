// Client-side helpers for multi-agent tasks.
export const PCOLOR: Record<string, { name: string; color: string; short: string }> = {
  anthropic: { name: 'Claude', color: '#d97757', short: 'C' },
  openai: { name: 'ChatGPT', color: '#10a37f', short: 'G' },
  gemini: { name: 'Gemini', color: '#4285f4', short: 'Ge' },
  deepseek: { name: 'DeepSeek', color: '#4d6bfe', short: 'D' },
  xai: { name: 'Grok', color: '#1c1d1b', short: 'X' },
  openrouter: { name: 'OpenRouter', color: '#6467f2', short: 'OR' },
  system: { name: 'EasyFounder', color: '#6b6f68', short: 'EF' },
};
export type Step = {
  id: string; agent: string; role: string; kind: 'text' | 'image' | 'video' | 'review' | 'social_draft'; provider: string; model: string;
  instruction: string; needs: string[]; approval?: boolean; approved?: boolean;
  status: 'waiting' | 'running' | 'needs_approval' | 'done' | 'failed' | 'skipped';
  output?: { text?: string; media?: { id: string; url: string; mime: string }[] } | null; error?: string | null;
  started_at?: string | null; finished_at?: string | null; ms?: number | null; tokens?: { input: number; output: number } | null; progress?: string | null;
};
export type Flow = { id: string; title: string; business: string; goal: string; template: string; status: 'draft' | 'running' | 'waiting' | 'done' | 'failed'; steps: Step[]; created_at: string; updated_at: string };
export const ST_LABEL: Record<Step['status'], string> = { waiting: 'Opekkha', running: 'Kaj cholche…', needs_approval: 'Tomar OK lagbe', done: 'Done', failed: 'Failed', skipped: 'Skipped' };
export const FLOW_LABEL: Record<Flow['status'], string> = { draft: 'Draft', running: 'Cholche', waiting: 'Tomar OK lagbe', done: 'Shesh', failed: 'Error' };
/** Columns by dependency depth, so parallel agents sit side by side. */
export function levels(steps: Step[]): Step[][] {
  const depth = new Map<string, number>();
  const d = (s: Step): number => { if (depth.has(s.id)) return depth.get(s.id)!; const v = s.needs.length ? 1 + Math.max(...s.needs.map((n) => { const x = steps.find((y) => y.id === n); return x ? d(x) : 0; })) : 0; depth.set(s.id, v); return v; };
  const out: Step[][] = [];
  for (const s of steps) (out[d(s)] ??= []).push(s);
  return out.filter(Boolean);
}
export async function call<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { 'content-type': 'application/json' }, cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: { message?: string } }).error?.message || 'HTTP ' + r.status);
  return j as T;
}
