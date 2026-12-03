import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { needOwner } from '@/lib/bots/store';
import { db } from '@/lib/db';
import { prisma } from '@/lib/prisma';
import { cfg } from '@/lib/config';
import { searchKnowledge } from '@/lib/kb';
import { searchWeb, webStatus } from '@/lib/inbox/web';
import { listFiles } from '@/lib/inbox/files';
import { productStats } from '@/lib/inbox/products';

export const dynamic = 'force-dynamic';
const hostOf = (u: string) => { try { return new URL(u.includes('://') ? u : 'https://' + u).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Everything the AI reads, in one place. ?q= searches the Knowledge Store (courses + notes) and the websites/files. */
export const GET = handle(async (req: Request) => {
  const p = await needPrincipal(req, 'read');
  needOwner(p);
  const q = new URL(req.url).searchParams.get('q')?.trim();
  if (q) {
    const [store, web] = await Promise.all([searchKnowledge(q, 8).catch(() => []), searchWeb(q, 6).catch(() => [])]);
    return json({ q, store: store.map((h) => ({ source: h.source, pages: h.pages, kind: h.kind, text: h.text.slice(0, 700), score: Math.round(h.score * 10) / 10 })), web: web.map((h) => ({ title: h.title, url: h.url, text: h.text.slice(0, 700) })) });
  }
  const [chunks, notes, files, web, prods, u1, u2, job] = await Promise.all([
    db(p).collection('kb_chunks').limit(5000).get(),
    db(p).collection('kb_notes').limit(5000).get(),
    listFiles(), webStatus(), productStats(), cfg('WEBSITE_URL'), cfg('WEBSITE_URL_2'),
    prisma.job.findFirst({ where: { kind: 'inbox_web_sync' }, orderBy: { createdAt: 'desc' }, select: { status: true, createdAt: true, error: true } }),
  ]);
  const bySrc = new Map<string, { source: string; docs: number; chunks: number }>();
  for (const c of chunks) {
    const d = c.data as { src?: string; title?: string; chunks?: unknown[] };
    const k = String(d.src || d.title || 'Unknown');
    const x = bySrc.get(k) ?? { source: k, docs: 0, chunks: 0 };
    x.docs++; x.chunks += d.chunks?.length ?? 0; bySrc.set(k, x);
  }
  const noteBiz: Record<string, number> = {};
  for (const n of notes) { const b = String((n.data as { business?: string }).business || 'all'); noteBiz[b] = (noteBiz[b] || 0) + 1; }
  const site = (url?: string) => { const h = url ? hostOf(url) : ''; return h ? { host: h, url: url!, pages: web.sites[h]?.pages ?? 0, last: web.sites[h]?.last ?? null, products: prods[h] ?? 0 } : null; };
  return json({
    store: [...bySrc.values()].sort((a, b) => b.chunks - a.chunks),
    notes: { total: notes.length, by: noteBiz },
    sites: [site(u1), site(u2)].filter(Boolean),
    files,
    sync: job ? { status: job.status, at: job.createdAt, error: job.error } : null,
  });
});
