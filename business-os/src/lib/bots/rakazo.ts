// Client for the Rakazo bot server (bots.easyfounder.si). Rakazo owns the bots, their computers, memory,
// group chats and model connections; the Command Center lists the bots, hands them tasks and chats with them
// through Rakazo's public API (OpenAI-compatible /api/v1 + task API). Server-side only: the key never reaches the browser.
import { cfg } from '../config';

export type RakazoBot = { id: string; name: string; space: string };
export type RakazoTask = {
  id: string; bot_id: string; status: 'working' | 'needs_input' | 'completed' | 'failed' | 'cancelled';
  output: string; question: string | null; error: unknown; created_at: string; updated_at: string;
};

const DEFAULT_URL = 'https://bots.easyfounder.si';

export async function rakazoSettings() {
  const url = ((await cfg('RAKAZO_URL')) || DEFAULT_URL).replace(/\/+$/, '');
  const key = await cfg('RAKAZO_API_KEY');
  const brain = (await cfg('RAKAZO_BRAIN_BOT')) || 'Brain';
  return { url, key, brain };
}

export class BotServerError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

async function call(path: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const { url, key } = await rakazoSettings();
  if (!key) throw new BotServerError(400, 'not_configured', 'Bot server API key nei. Admin → Integrations → "AI bots (Rakazo)" e key din.');
  const r = await fetch(url + path, {
    ...init,
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(init.timeoutMs ?? 20000),
    cache: 'no-store',
  }).catch((e) => { throw new BotServerError(502, 'unreachable', 'Bot server e pouchano jacche na: ' + String((e as Error).message || e)); });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    let msg = body.slice(0, 300);
    try { msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message || msg; } catch { /* plain text */ }
    throw new BotServerError(r.status === 401 ? 400 : 502, r.status === 401 ? 'bad_key' : 'bot_server_error', `Bot server ${r.status}: ${msg}`);
  }
  return r;
}

export async function listBots(): Promise<RakazoBot[]> {
  const r = await call('/api/v1/models');
  const j = (await r.json()) as { data?: { id: string; name?: string; owned_by?: string }[] };
  return (j.data ?? []).map((m) => ({ id: m.id, name: m.name || m.id, space: m.owned_by || '' }));
}

export async function createTask(bot: string, input: string): Promise<RakazoTask> {
  const r = await call('/api/v1/tasks', { method: 'POST', body: JSON.stringify({ bot, input }) });
  return (await r.json()) as RakazoTask;
}

export async function getTask(id: string): Promise<RakazoTask> {
  const r = await call('/api/v1/tasks/' + encodeURIComponent(id));
  return (await r.json()) as RakazoTask;
}

export async function sendTaskMessage(id: string, input: string): Promise<RakazoTask> {
  const r = await call('/api/v1/tasks/' + encodeURIComponent(id) + '/messages', { method: 'POST', body: JSON.stringify({ input }) });
  return (await r.json()) as RakazoTask;
}

/** One chat turn with a bot, streamed (OpenAI chat.completions SSE). Rakazo keeps the history: send only the new message. */
export async function chatStream(bot: string, text: string): Promise<Response> {
  return call('/api/v1/chat/completions', {
    method: 'POST',
    body: JSON.stringify({ model: bot, stream: true, messages: [{ role: 'user', content: text }] }),
    timeoutMs: 15 * 60 * 1000,
  });
}

/** The instruction the Brain bot gets when a whole team is given a task. Pure, tested. */
export function teamBrief(team: { name: string; members: string[]; goal?: string; businessName?: string }, task: string) {
  return [
    `TEAM TASK for team "${team.name}".`,
    team.businessName ? `This team works only for the business "${team.businessName}". Keep every answer about this business.` : '',
    team.goal ? `Team purpose: ${team.goal}` : '',
    `Team members (message them by name, they are your teammates): ${team.members.join(', ')}.`,
    'You are the lead. Split the task into parts, give each part to the member best suited for it, check their answers,',
    'ask for fixes if something is weak, then give ONE combined final result. Before anything is published, sent, paid or',
    'deployed, stop and ask for approval. Label facts from data as FACT and guesses as HYPOTHESIS.',
    '',
    'TASK:',
    task,
  ].filter((l, i) => l !== '' || i > 2).join('\n');
}
