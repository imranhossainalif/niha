// Restore a Drive backup (easyfounder-YYYY-MM-DD.json.gz) back into the dashboard through the API.
// Writes are batched 500 at a time via POST /api/v1/batch, so every row still passes the normal access checks.
//
// Usage:
//   EASYFOUNDER_API_KEY=bos_... npx tsx scripts/restore_backup.ts <backup.json.gz> [--base URL] [--dry-run] [--only tasks,loans]
//
// Needs a key WITH WRITE scope (Admin → API keys). `set` overwrites the doc with the backed-up version,
// so run it only when you mean to replace live data.
import fs from 'node:fs';
import zlib from 'node:zlib';

type Doc = { collection: string; id: string; data: Record<string, unknown> };

function args() {
  const argv = process.argv.slice(2);
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const val = (name: string, dflt: string) => {
    const i = argv.indexOf('--' + name);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt;
  };
  return {
    file: argv.find((a) => !a.startsWith('--') && !argv[argv.indexOf(a) - 1]?.startsWith('--')) || '',
    base: val('base', 'https://os.easyfounder.si').replace(/\/$/, ''),
    only: val('only', '').split(',').map((s) => s.trim()).filter(Boolean),
    dry: flags.has('--dry-run'),
  };
}

async function main() {
  const { file, base, only, dry } = args();
  if (!file) throw new Error('Usage: npx tsx scripts/restore_backup.ts <backup.json.gz> [--base URL] [--dry-run] [--only col1,col2]');
  const key = process.env.EASYFOUNDER_API_KEY || '';
  if (!key && !dry) throw new Error('EASYFOUNDER_API_KEY is not set (needs a WRITE key)');
  if (!fs.existsSync(file)) throw new Error('No such file: ' + file);

  const raw = fs.readFileSync(file);
  const text = file.endsWith('.gz') ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8');
  const backup = JSON.parse(text) as { format?: string; taken_at?: string; counts?: unknown; upserts?: Doc[] };
  if (backup.format !== 'easyfounder-backup-v1') throw new Error('Not an EasyFounder backup file (format: ' + backup.format + ')');
  const docs = (backup.upserts || []).filter((d) => !only.length || only.includes(d.collection));
  if (!docs.length) throw new Error('Backup holds no documents for this filter');

  const byCol: Record<string, number> = {};
  for (const d of docs) byCol[d.collection] = (byCol[d.collection] || 0) + 1;
  console.log(`Backup from ${backup.taken_at ?? '?'} — ${docs.length} docs, ${Object.keys(byCol).length} collections`);
  console.log(Object.entries(byCol).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n]) => `${c}:${n}`).join('  '));
  if (dry) { console.log('--dry-run: nothing written'); return; }

  let done = 0, failed = 0;
  const errors: string[] = [];
  for (let i = 0; i < docs.length; i += 500) {
    const chunk = docs.slice(i, i + 500);
    const r = await fetch(base + '/api/v1/batch', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ ops: chunk.map((d) => ({ op: 'set', collection: d.collection, id: d.id, data: d.data })) }),
    });
    if (!r.ok) {
      const t = await r.text();
      throw new Error(`batch ${i / 500 + 1} failed: HTTP ${r.status} ${t.slice(0, 300)}`);
    }
    const j = (await r.json()) as { results: { ok: boolean; id: string | null; error?: { message?: string } }[] };
    for (const res of j.results) {
      if (res.ok) done++;
      else { failed++; if (errors.length < 10) errors.push(`${res.id}: ${res.error?.message ?? 'error'}`); }
    }
    console.log(`  ${Math.min(i + 500, docs.length)}/${docs.length} …`);
  }
  console.log(`Restored: ${done} ok, ${failed} failed`);
  if (failed) { console.log(errors.join('\n')); process.exit(1); }
}

main().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
