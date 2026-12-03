import { saveKeysAction } from '@/app/settings/actions';
import type { configStatus } from '@/lib/config';
import type { HealthReport } from '@/lib/health';

type Field = Awaited<ReturnType<typeof configStatus>>[number];
type Look = { label: string; color: string; bg: string; border: string };
const OK: Look = { label: '✓ Connected', color: '#15803d', bg: '#ecfdf3', border: '#86d7a4' };
const SAVED: Look = { label: '✓ Saved', color: '#15803d', bg: '#f1fbf4', border: '#a9e2bd' };
const ENV: Look = { label: '✓ Server .env', color: '#15803d', bg: '#f1fbf4', border: '#a9e2bd' };
const BAD: Look = { label: '✕ Saved, kaj korche na', color: '#b42318', bg: '#fef3f2', border: '#f4a29a' };
const WARN: Look = { label: '! Saved, check korun', color: '#b54708', bg: '#fffaeb', border: '#f5cf7a' };
const NONE: Look = { label: '— nai', color: '#6b6f68', bg: 'transparent', border: '' };

/** Key form for every integration (owner edits; admin sees which are set). Set keys show green; a key whose
 *  service check fails shows red, using the last health check (Settings → API o connection). */
export function IntegrationsForm({ integrations, isOwner, back, only, health }: { integrations: Field[]; isOwner: boolean; back: '/admin' | '/settings'; only?: string[]; health?: HealthReport | null }) {
  const list = only ? integrations.filter((f) => only.includes(f.key)) : integrations;
  const byKey = new Map<string, string>();
  for (const i of health?.items ?? []) for (const k of (i as { keys?: string[] }).keys ?? []) if (!byKey.has(k) || i.status === 'bad') byKey.set(k, i.status);
  const look = (f: Field): Look => {
    if (!f.source) return NONE;
    const st = byKey.get(f.key);
    if (st === 'bad') return BAD;
    if (st === 'warn') return WARN;
    if (st === 'ok') return OK;
    return f.source === 'env' ? ENV : SAVED;
  };
  if (!isOwner) return <table className="t"><tbody>{list.map((f) => { const l = look(f); return <tr key={f.key}><td>{f.label}</td><td style={{ color: l.color, fontWeight: 600 }}>{l.label}</td></tr>; })}</tbody></table>;
  return (
    <form action={saveKeysAction} className="grid gap-4">
      <input type="hidden" name="back" value={back} />
      {[...new Set(list.map((f) => f.group))].map((g) => {
        const fields = list.filter((f) => f.group === g);
        const set = fields.filter((f) => f.source).length;
        const anyBad = fields.some((f) => look(f) === BAD);
        return (
          <fieldset key={g} className="grid gap-2 sm:grid-cols-2" style={{ border: '1px solid ' + (anyBad ? '#f4a29a' : set ? '#a9e2bd' : 'var(--line, #e3e5e0)'), borderRadius: 12, padding: '10px 12px 12px', background: set && !anyBad ? '#f6fdf8' : undefined }}>
            <legend className="mb-1 font-semibold" style={{ padding: '0 6px', display: 'flex', gap: 8, alignItems: 'center' }}>
              {g}
              <span style={{ fontSize: 11.5, fontWeight: 700, borderRadius: 99, padding: '2px 8px', color: anyBad ? BAD.color : set ? '#15803d' : '#6b6f68', background: anyBad ? BAD.bg : set ? '#dcfce7' : '#f1f2ef' }}>
                {anyBad ? 'problem' : set ? `${set}/${fields.length} set` : 'not connected'}
              </span>
            </legend>
            {fields.map((f) => {
              const l = look(f);
              return (
                <label key={f.key} className="grid gap-1 text-sm">
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {f.label}
                    <span style={{ fontSize: 11, fontWeight: 700, color: l.color, background: l.bg === 'transparent' ? '#f1f2ef' : l.bg, border: l.border ? '1px solid ' + l.border : undefined, borderRadius: 99, padding: '1px 7px' }}>
                      {l.label}{f.source === 'admin' && f.display ? ' ' + f.display : ''}
                    </span>
                  </span>
                  {f.key === 'GOOGLE_SERVICE_ACCOUNT_JSON'
                    ? <textarea className="input" name={f.key} rows={2} placeholder={f.source ? '(saved; notun dile bodlabe)' : f.help} disabled={f.source === 'env'} style={l.border ? { borderColor: l.border, background: l.bg } : undefined} />
                    : <input className="input" name={f.key} type={f.secret ? 'password' : 'text'} autoComplete="off" placeholder={f.source && f.secret ? '(saved; notun dile bodlabe)' : f.source ? String(f.display) : f.help} disabled={f.source === 'env'} style={l.border ? { borderColor: l.border, background: l.bg } : undefined} />}
                </label>
              );
            })}
          </fieldset>
        );
      })}
      <div><button className="btn btn-primary" type="submit">Save</button></div>
    </form>
  );
}
