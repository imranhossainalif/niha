import { handle, json } from '@/lib/http';
import { needPrincipal } from '@/lib/apiutil';
import { allowedBusinesses } from '@/lib/access';
import { kidscareCenter } from '@/lib/cc/workspace/kidscare';

export const dynamic = 'force-dynamic';

/** A business workspace: departments → modules with live numbers, today's brief and the decisions waiting for you. */
export const GET = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const p = await needPrincipal(req, 'read');
  const allowed = allowedBusinesses(p);
  if (allowed && !allowed.includes(id)) throw Object.assign(new Error('Ei business e tomar access nai'), { status: 403, code: 'permission_denied' });
  if (id !== 'kidscare') throw Object.assign(new Error('Ei business er notun workspace ekhono toiri hoy nai'), { status: 404, code: 'not_found' });
  return json(await kidscareCenter(p));
});
