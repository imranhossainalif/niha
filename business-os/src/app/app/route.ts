import fs from 'node:fs/promises';
import path from 'node:path';
import { requestPrincipal } from '@/lib/session';
import { legacyDocument } from '@/lib/legacy/patches';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

let cached: { mtime: number; html: string } | null = null;

// Inside the Command Center the legacy screens run embedded (?embed=1): its own sidebar is hidden, the Command Center
// sidebar is the only navigation. Opened on its own, /app now sends people to the Command Center.
const EMBED_CSS = `<style id="cc-embed">.side,.brand-m,#tabs,.toprow>div:first-child{display:none!important}.top{padding-top:10px}.app{grid-template-columns:minmax(0,1fr)!important}body{background:var(--bg)}</style><link rel="stylesheet" href="/legacy/cc-embed.css">`;

/** The full legacy dashboard (every tab), running against this server through /legacy/bos-shim.js. */
export async function GET(req: Request) {
  const p = await requestPrincipal(req);
  // Relative Location on purpose: behind the Caddy proxy `req.url` is built from PORT/hostname
  // (https://localhost:3000), so an absolute redirect sent the browser to the server's own localhost.
  if (!p) return new Response(null, { status: 302, headers: { location: '/login?next=/dashboard' } });
  const embed = new URL(req.url).searchParams.get('embed') === '1';
  if (!embed) return new Response(null, { status: 302, headers: { location: '/dashboard' } });
  const file = path.join(process.cwd(), 'legacy', 'business-os.html');
  const st = await fs.stat(file);
  if (!cached || cached.mtime !== st.mtimeMs) cached = { mtime: st.mtimeMs, html: legacyDocument(await fs.readFile(file, 'utf8')) };
  return new Response(cached.html.replace(/<\/html>\s*$/, EMBED_CSS + '\n</html>\n'), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
