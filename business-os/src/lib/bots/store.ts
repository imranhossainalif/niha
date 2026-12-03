// Command Center side of the bots: tasks we handed to Rakazo (bot_tasks) and our team definitions (bot_teams).
import { db } from '../db';
import type { Principal } from '../access';
import { isFull } from '../access';
import { memoryText } from '../cc/memory';
import { audit } from '../cc/audit';
import { createTask, getTask, listBots, rakazoSettings, teamBrief, type RakazoTask } from './rakazo';

export type Team = { name: string; members: string[]; goal?: string; created_at?: string };
export type BotTask = {
  rakazo_id: string; bot_id: string; bot_name: string; team?: string | null; input: string;
  status: RakazoTask['status']; output: string; question: string | null; error: string | null;
  created_at: string; updated_at: string; by: string;
  business?: string | null; module?: string | null;
};

export function needOwner(p: Principal) {
  if (!isFull(p)) throw Object.assign(new Error('Owner/admin only'), { status: 403, code: 'permission_denied' });
}

const errText = (e: unknown) => (e == null ? null : typeof e === 'string' ? e : (e as { message?: string }).message ?? JSON.stringify(e));
const fromRakazo = (t: RakazoTask) => ({ status: t.status, output: (t.output || '').slice(-60000), question: t.question ?? null, error: errText(t.error), updated_at: t.updated_at || new Date().toISOString() });

/** Start a task for one bot, or for a team (goes to the Brain bot with the team brief). */
export async function startTask(p: Principal, input: { bot?: string; team?: string; text: string; business?: string; module?: string }) {
  const store = db(p);
  const bots = await listBots();
  let botId = input.bot || '';
  let teamName: string | null = null;
  let text = input.text.trim();
  if (!text) throw Object.assign(new Error('Task text khali'), { status: 400, code: 'bad_request' });
  if (input.team) {
    const t = await store.collection('bot_teams').doc(input.team).get();
    if (!t) throw Object.assign(new Error('Team pawa jay nai'), { status: 404, code: 'not_found' });
    const team = t.data as Team;
    const { brain } = await rakazoSettings();
    const b = bots.find((x) => x.name.toLowerCase() === brain.toLowerCase());
    if (!b) throw Object.assign(new Error(`"${brain}" name e kono bot nai. Bot server e Brain bot banan (ba Admin e RAKAZO_BRAIN_BOT bodlan).`), { status: 400, code: 'no_brain' });
    botId = b.id;
    teamName = team.name;
    text = teamBrief(team, text);
  }
  const bot = bots.find((x) => x.id === botId || x.name === botId);
  if (!bot) throw Object.assign(new Error('Bot pawa jay nai'), { status: 404, code: 'not_found' });
  const mem = await memoryText(input.business ?? null).catch(() => '');
  const t = await createTask(bot.id, mem ? text + '\n\n' + mem : text);
  const now = new Date().toISOString();
  const doc: BotTask = {
    rakazo_id: t.id, bot_id: bot.id, bot_name: bot.name, team: teamName, input: input.text.trim(),
    ...fromRakazo(t), created_at: now, by: p.kind === 'user' ? p.email : 'system',
    business: input.business ?? null, module: input.module ?? null,
  };
  await store.collection('bot_tasks').doc(t.id).set(doc);
  await audit(p, teamName ? 'Gave team task' : 'Gave bot task', (teamName ? teamName + ' via ' : '') + bot.name, input.text.trim().split('\n')[0]);
  return { id: t.id, ...doc };
}

/** Latest tasks; the ones still running are refreshed from Rakazo (at most 10 per call). */
export async function listTasks(p: Principal, limit = 50) {
  const store = db(p);
  const rows = await store.collection('bot_tasks').orderBy('created_at', 'desc').limit(limit).get();
  let refreshed = 0;
  const out = [];
  for (const r of rows) {
    let d = r.data as BotTask;
    if ((d.status === 'working' || d.status === 'needs_input') && refreshed < 10) {
      refreshed++;
      try {
        const t = await getTask(d.rakazo_id);
        const next = { ...d, ...fromRakazo(t) };
        if (next.status !== d.status || next.output !== d.output || next.question !== d.question) await store.collection('bot_tasks').doc(r.id).set(next);
        d = next;
      } catch { /* bot server unreachable: show last known state */ }
    }
    out.push({ id: r.id, ...d });
  }
  return out;
}
