import Link from 'next/link';
import { Plug, ExternalLink } from 'lucide-react';
import { PageHead, Card, Badge, type Tone } from '@/components/cc/ui';
import { latestHealth } from '@/lib/health';

export const metadata = { title: 'Integrations' };
export const dynamic = 'force-dynamic';

const TONE: Record<string, Tone> = { ok: 'green', warn: 'amber', bad: 'red', off: 'grey' };
const LABEL: Record<string, string> = { ok: 'Connected', warn: 'Check', bad: 'Error', off: 'Not set' };
const PLANNED = [
  ['OpenAI (ChatGPT)', 'Universal Chat + agents'], ['Google Gemini', 'Universal Chat + agents'], ['xAI Grok', 'Universal Chat + agents'],
  ['DeepSeek', 'Low-cost agent runs'], ['OpenRouter', 'One key for many models'], ['n8n', 'Workflows + automations (n8n.easyfounder.si)'],
  ['Hermes Agent', 'Self-hosted agent on the VPS'], ['Slack', 'Team summaries'], ['Notion', 'Knowledge sync'],
];

export default async function Integrations() {
  const h = await latestHealth().catch(() => null);
  return (
    <>
      <PageHead title="Integrations" sub={h ? 'Live status from the hourly health check · last ' + new Date(h.checked_at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : 'Live status from the hourly health check'} demo={false}>
        <Link href="/settings" className="cc-btn">Open API o connection</Link>
        <Link href="/admin" className="cc-btn dark"><Plug />Keys (Admin)</Link>
      </PageHead>
      <Card title="Connected now">
        {!h && <div className="cc-empty">Health check ekhono chole nai. Settings → API o connection theke "Check now" din.</div>}
        <div className="cc-g3" style={{ gap: 12 }}>
          {(h?.items ?? []).map((i) => (
            <div key={i.id} style={{ border: '1px solid var(--cc-line)', borderRadius: 14, padding: 14, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><b style={{ flex: 1 }}>{i.name}</b><Badge tone={TONE[i.status] ?? 'grey'} dot>{LABEL[i.status] ?? i.status}</Badge></div>
              <div className="cc-row-s">{i.summary}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Coming next" right={<Badge tone="amber">Not wired yet</Badge>}>
        <div className="cc-g3" style={{ gap: 12 }}>
          {PLANNED.map(([n, d]) => (
            <div key={n} style={{ border: '1.5px dashed #cfd2cc', borderRadius: 14, padding: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
              <div style={{ flex: 1 }}><b>{n}</b><div className="cc-row-s">{d}</div></div><ExternalLink size={16} className="cc-muted" />
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
