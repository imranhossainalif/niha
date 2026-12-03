// Prompt library (Command Center → Prompts). One doc per prompt in `prompts`. Starter prompts are added once,
// the first time the library is opened empty; after that the owner edits freely.
import { db } from '../db';
import type { Principal } from '../access';

export type Prompt = { title: string; category: string; body: string; tags?: string[]; uses?: number; created_at?: string; updated_at?: string };

const STARTERS: Prompt[] = [
  { category: 'Content', title: '4-week social content plan', body: 'Brand: [brand name]\nAudience: [who]\nGoal this month: [goal]\n\nMake a 4-week social media plan: 4 posts + 2 reels per week. For each item give: day, format, hook (first line), main message, CTA. Mix education, proof and offer. Keep the brand voice: [voice]. Label any guess about what will perform as HYPOTHESIS.' },
  { category: 'Content', title: 'Reel script (30 sec)', body: 'Write a 30-second reel script about [topic] for [brand].\n- 0-3s: a hook that stops the scroll\n- 3-25s: 3 short beats, one idea each, with on-screen text\n- 25-30s: one clear CTA\nGive shot list + on-screen text + voiceover lines. Language: [Bangla/English].' },
  { category: 'Ads', title: 'Ad angles from evidence', body: 'Product: [product + link]\nCompetitors: [names]\n\nStep 1 — research: check our live product page, the Meta Ad Library for the competitors and our own past ad results ([paste numbers]).\nStep 2 — write 5 ad angles (problem, solution, comparison, proof, curiosity). For each: headline, primary text (under 125 chars), and the FACT it is based on.\nNo guarantees on CPM, CTR or sales.' },
  { category: 'Ads', title: 'Meta ad performance check', body: 'Here are my ad results for the last 7 days:\n[paste: campaign, spend, impressions, clicks, CTR, CPM, purchases, ROAS]\n\nSort each ad into Stop / Hold / Scale with one line why. Separate FACT (from the numbers) and HYPOTHESIS (your reading). Suggest 2 tests for next week.' },
  { category: 'Sales & Outreach', title: 'Cold email — local SEO (US)', body: 'Business: [name], [city], website [url], Google rating [x]\nOne real detail I noticed: [detail]\n\nWrite a cold email (under 90 words) from Local Revenue Flow offering local SEO. Mention the detail, one specific problem I see, a soft question as CTA. No hype, no promises of rankings. Give 2 subject lines.' },
  { category: 'Sales & Outreach', title: 'Follow-up after no reply', body: 'My first message to [name] was:\n[paste]\nNo reply after [x] days. Write follow-up #2 (under 60 words) that adds one new useful thing (tip, example or short audit point) and makes replying easy.' },
  { category: 'Customer support', title: 'Kids Care reply (Bangla)', body: 'Customer message:\n[paste]\n\nReply in Bangla script, call the customer "আপু", short paragraphs. Answer only what was asked. Use prices/offers only from this list: [paste price list]. No health, cure or weight-gain claims — for health questions suggest asking their doctor.' },
  { category: 'Research', title: 'Competitor snapshot', body: 'Competitor: [name + website + Facebook page]\n\nGive me: what they sell and prices, their main promise, their best-performing posts/ads (from the ad library), reviews (good and bad themes), and 3 gaps we can use. Give sources for every claim.' },
  { category: 'Research', title: 'Niche validation', body: 'Niche idea: [niche] in [country/city]\n\nCheck: demand (search volume, trends), competition (top 10 players), how buyers pay, average deal size, and the main risk. End with GO / WAIT / NO and why. Label FACT vs HYPOTHESIS.' },
  { category: 'SEO', title: 'Blog article brief', body: 'Keyword: [keyword]\nSite: [url]\n\nMake an article brief: search intent, title (under 60 chars), meta description, H2/H3 outline, questions to answer (People Also Ask), internal links to add, and 3 sources to cite.' },
  { category: 'Finance', title: 'Monthly P&L summary', body: 'Numbers for [month]:\n[paste income, product cost, ad spend, delivery, salaries, other costs]\n\nMake a small P&L table, then 3 short points: what went up/down vs last month, the biggest cost to cut, and cash left. Run the maths exactly.' },
  { category: 'Bots & teams', title: 'Team task for Brain', body: 'TEAM TASK\nGoal: [what done looks like]\nDeadline: [date]\nUse: Research for facts, Content for drafts, Sales for lead lists.\nSplit the work, check each part, and give me ONE combined result with what still needs my approval.' },
];

export async function listPrompts(p: Principal) {
  const col = db(p).collection('prompts');
  let rows = await col.limit(1000).get();
  if (rows.length === 0) {
    const now = new Date().toISOString();
    for (const s of STARTERS) await col.add({ ...s, uses: 0, created_at: now, updated_at: now });
    rows = await col.limit(1000).get();
  }
  return rows.map((r) => ({ id: r.id, ...(r.data as Prompt) })).sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0) || a.title.localeCompare(b.title));
}
