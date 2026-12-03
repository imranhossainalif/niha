import { beanSvg, parseBean } from '@/lib/bots/bean';

// Public on purpose: an icon is just a picture made from its key ("bean:<color>:<prop>:<top>.svg"). Cached for a year.
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const b = parseBean(decodeURIComponent(key).replace(/\.svg$/, ''));
  if (!b) return new Response('unknown icon', { status: 404 });
  return new Response(beanSvg(b), { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });
}
