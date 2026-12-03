// Memory = standing rules and facts every agent must follow (collection agent_memory). They are added to the
// server-side assistant's system prompt, to every Team-task (agent flow) step, and to tasks sent to the bot server.
import { db } from '../db';
import { SYSTEM, type Principal } from '../access';

export type Memory = { text: string; business: string; kind: 'rule' | 'fact' | 'preference'; on: boolean; by: string; created_at: string; updated_at: string };
export type MemoryRow = Memory & { id: string };

// The owner's stated rules (CLAUDE.md "Non-negotiable product rules"), added once so the page starts useful.
const SEED: Omit<Memory, 'created_at' | 'updated_at' | 'by' | 'on'>[] = [
  { text: 'Kids Care BD is baby food: never make health, cure or weight-gain claims, and never invent prices or offers.', business: 'kidscare', kind: 'rule' },
  { text: 'In any analysis, label FACT (from data) and HYPOTHESIS (inference) separately. Never promise CPM, CTR or sales numbers.', business: 'all', kind: 'rule' },
  { text: 'Lottery or draw offers need prior Ministry of Commerce permission (BD Digital Commerce Guidelines 2021, 3.1.8).', business: 'kidscare', kind: 'rule' },
  { text: 'Nothing is published, sent, paid or deployed without the owner’s approval. Agents draft; the owner approves.', business: 'all', kind: 'rule' },
  { text: 'Talk to Imran in Banglish. Customer-facing Kids Care replies are in Bangla script and call everyone "আপু".', business: 'all', kind: 'preference' },
];

async function seedOnce() {
  const flag = db(SYSTEM).collection('cc_flags').doc('memory_seeded');
  if (await flag.get()) return;
  const now = new Date().toISOString();
  for (const s of SEED) await db(SYSTEM).collection('agent_memory').add({ ...s, on: true, by: 'Imran (CLAUDE.md rules)', created_at: now, updated_at: now });
  await flag.set({ at: now });
}

export async function listMemory(p: Principal): Promise<MemoryRow[]> {
  await seedOnce();
  const rows = await db(p).collection('agent_memory').limit(1000).get();
  return rows.map((r) => ({ id: r.id, ...(r.data as unknown as Memory) })).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

let cache: { at: number; rows: MemoryRow[] } | null = null;
export const invalidateMemory = () => { cache = null; };

/** Prompt block with the rules for one business (plus the "all" ones). Empty string when there are none. */
export async function memoryText(business?: string | null): Promise<string> {
  if (!cache || Date.now() - cache.at > 60e3) cache = { at: Date.now(), rows: await listMemory(SYSTEM).catch(() => []) };
  const rows = cache.rows.filter((m) => m.on && (m.business === 'all' || !business || m.business === business)).slice(0, 40);
  if (!rows.length) return '';
  return 'OWNER MEMORY (standing rules and facts, always follow):\n' + rows.map((m) => '- ' + m.text).join('\n');
}
