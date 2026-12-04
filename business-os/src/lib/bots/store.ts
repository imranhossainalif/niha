// Command Center side of the bots: tasks we handed to Rakazo (bot_tasks) and our team definitions (bot_teams).
import { db } from '../db';
import type { Principal } from '../access';
import { isFull } from '../access';
import { memoryText } from '../cc/memory';
import { audit } from '../cc/audit';
import { BIZ, bizName } from '../business';
import { createTask, getTask, listBots, rakazoSettings, teamBrief, type RakazoTask } from './rakazo';

export type Team = { name: string; members: string[]; goal?: string; created_at?: string; business?: string | null };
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
export async function startTask(p: Principal, input0: { bot?: string; team?: string; text: string; business?: string; module?: string }) {
  let input = input0;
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
    if (team.business && !input.business) input = { ...input, business: team.business };
    const names = team.members.map((id) => bots.find((x) => x.id === id)?.name ?? id);
    text = teamBrief({ ...team, members: names, businessName: team.business ? bizName(team.business) : undefined }, text);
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

// Which bots each business team starts with (matched by bot name; only bots that exist are used, at most 10).
const TEAM_PICKS: Record<string, RegExp[]> = {
  kidscare: [/^content$/i, /^sales$/i, /^support$/i, /social lead/i, /social writer/i, /^research$/i, /quality/i, /content performance/i],
  lrf: [/niche/i, /prospect auditor/i, /email & call/i, /reply & relationship/i, /closer/i, /social lead/i, /social writer/i, /quality/i],
  localservicehq: [/^lshq/i, /seo & aeo desk/i, /site audit/i],
  itevs: [/sell bot/i, /site audit/i, /seo \/ aeo auditor/i, /^content$/i, /fiverr/i, /upwork/i, /^sales$/i],
  personalbrand: [/^content$/i, /social writer/i, /twitter guru/i, /^research$/i, /content performance/i],
  insafia: [/^content$/i, /social writer/i, /^sales$/i, /^research$/i, /quality/i],
  hajj: [/^content$/i, /social writer/i, /^research$/i, /^sales$/i],
  others: [/^research$/i, /^content$/i, /web ops/i],
  personal: [/morning briefing/i, /finance/i, /^research$/i, /legal/i, /token officer/i],
};

/** Every workspace gets one team named after its business (created once, editable afterwards). Returns the teams it made. */
export async function ensureWorkspaceTeams(p: Principal) {
  const { key } = await rakazoSettings();
  if (!key) return [];
  const [bots, rows] = await Promise.all([listBots(), db(p).collection('bot_teams').limit(500).get()]);
  const have = new Set(rows.map((r) => (r.data as Team).business).filter(Boolean));
  const made: string[] = [];
  for (const b of BIZ) {
    if (have.has(b.id)) continue;
    const members = [...new Set((TEAM_PICKS[b.id] ?? []).flatMap((re) => bots.filter((x) => re.test(x.name)).map((x) => x.id)))].slice(0, 10);
    if (members.length < 2) continue;
    await db(p).collection('bot_teams').add({ name: b.name, members, goal: `${b.name} er shob kaj. Owner ekhane kaj dey; Brain kaj bhag kore member der dey, check kore, ek result ferot dey.`, business: b.id, created_at: new Date().toISOString() });
    made.push(b.name);
  }
  if (made.length) await audit(p, 'Created workspace teams', made.join(', '));
  return made;
}
