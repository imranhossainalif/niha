import Link from 'next/link';
import { ExternalLink, KeyRound } from 'lucide-react';
import { PageHead, Card, Badge } from '@/components/cc/ui';
import { configStatus } from '@/lib/config';
import { rakazoSettings, listBots } from '@/lib/bots/rakazo';
import { sessionPrincipal } from '@/lib/session';
import { isFull } from '@/lib/access';
import { redirect } from 'next/navigation';

export const metadata = { title: 'API Keys' };
export const dynamic = 'force-dynamic';

const MODELS = [
  ['Claude (Anthropic)', 'API key, or Claude Pro/Max sign-in'],
  ['ChatGPT (OpenAI)', 'API key, or ChatGPT plan sign-in'],
  ['DeepSeek', 'API key'],
  ['Gemini (Google)', 'API key'],
  ['Grok (xAI)', 'API key'],
  ['OpenRouter', 'One key for 300+ models'],
];

export default async function Keys() {
  const p = await sessionPrincipal();
  if (!p || !isFull(p)) redirect('/dashboard');
  const [fields, rk] = await Promise.all([configStatus(), rakazoSettings()]);
  let bots: number | null = null;
  let botErr = '';
  if (rk.key) { try { bots = (await listBots()).length; } catch (e) { botErr = String((e as Error).message); } }
  const groups = Array.from(new Set(fields.map((f) => f.group)));
  return (
    <>
      <PageHead title="API Keys" sub="Where every key lives. Keys are stored encrypted and never shown in full." demo={false}>
        <Link href="/admin" className="cc-btn dark"><KeyRound />Edit keys (Admin)</Link>
      </PageHead>
      <div className="cc-g2">
        <Card title="Bot server (Rakazo)" right={<Badge tone={bots !== null ? 'green' : rk.key ? 'red' : 'grey'} dot>{bots !== null ? `Connected · ${bots} bots` : rk.key ? 'Error' : 'Not connected'}</Badge>}>
          <div className="cc-row-s" style={{ marginBottom: 10 }}>{rk.url}{botErr && <> — {botErr}</>}</div>
          <div className="cc-row-s">Bots use the models connected on the bot server. Add model keys or sign-ins there, once, and every bot can use them:</div>
          <table className="cc-table" style={{ marginTop: 8 }}><tbody>{MODELS.map(([m, how]) => <tr key={m}><td><b>{m}</b></td><td className="cc-muted">{how}</td></tr>)}</tbody></table>
          <a className="cc-btn" style={{ marginTop: 12 }} href={rk.url} target="_blank" rel="noreferrer"><ExternalLink />Bot server → Settings → Models</a>
        </Card>
        <Card title="How to connect">
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8, fontSize: 14 }}>
            <li>Bot server e model connect korun (key ba login).</li>
            <li>Bot server → Settings → API keys → Create key.</li>
            <li>Admin → Integrations → "AI bots (Rakazo)" → key paste → Save.</li>
            <li>AI Agents page e bot gulo live chole ashbe.</li>
          </ol>
          <div className="cc-row-s" style={{ marginTop: 10 }}>Never paste keys into a chat. Type them only in these settings pages.</div>
        </Card>
      </div>
      <Card title="EasyFounder keys">
        <table className="cc-table">
          <thead><tr><th>Group</th><th>Key</th><th>Value</th><th>Source</th></tr></thead>
          <tbody>
            {groups.flatMap((g) => fields.filter((f) => f.group === g).map((f, i) => (
              <tr key={f.key}><td className="cc-muted">{i === 0 ? g : ''}</td><td><b>{f.label}</b></td><td style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12.5 }}>{f.display || '—'}</td>
                <td>{f.source ? <Badge tone="green">{f.source === 'env' ? 'Server env' : 'Admin'}</Badge> : <Badge tone="grey">Not set</Badge>}</td></tr>
            )))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
