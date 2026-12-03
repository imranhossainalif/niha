import { Network, Route, ShieldCheck, Gauge as GaugeIc, Plus } from 'lucide-react';
import { PageHead, Card, Stat, ModelChip, Badge, Prog, Toggle } from '@/components/cc/ui';
import { MODELS, type ModelId } from '@/components/cc/sample';

export const metadata = { title: 'AI Gateway' };

const ROUTES: [ModelId, string, string, number, boolean][] = [
  ['claude', 'claude-opus-5-5 / haiku-5-5', 'Analysis, long docs, InboxPilot', 34, true],
  ['chatgpt', 'gpt-4.1', 'Copy, scripts, design briefs', 28, true],
  ['gemini', 'gemini-2.5-pro', 'Support agent, large context', 17, true],
  ['grok', 'grok-4', 'Trend + X research', 8, false],
  ['deepseek', 'deepseek-chat', 'Cheap bulk runs', 9, true],
  ['hermes', 'Hermes Agent (self-hosted)', 'Long-running tool agent', 4, false],
];

export default function Gateway() {
  return (
    <>
      <PageHead title="AI Gateway" sub="One endpoint for every model: routing, fallbacks, budgets and logging.">
        <span className="cc-btn dark"><Plus />Add Model</span>
      </PageHead>
      <div className="cc-g4">
        <Stat icon={Network} label="Models connected" value="6" tone="grey" />
        <Stat icon={Route} label="Requests today" value="3,412" tone="blue" />
        <Stat icon={GaugeIc} label="Avg. latency" value="1.8s" tone="violet" />
        <Stat icon={ShieldCheck} label="Fallbacks used" value="12" tone="amber" />
      </div>
      <Card title="Routing" right={<span className="cc-muted" style={{ fontSize: 13 }}>share of requests</span>}>
        <table className="cc-table">
          <thead><tr><th>Provider</th><th>Model</th><th>Used for</th><th>Share</th><th>Enabled</th></tr></thead>
          <tbody>
            {ROUTES.map(([id, m, use, pct, on]) => (
              <tr key={id}><td><ModelChip id={id} /></td><td style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }}>{m}</td><td className="cc-muted">{use}</td>
                <td style={{ minWidth: 140 }}><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Prog v={pct * 2.5} /><b style={{ fontSize: 13 }}>{pct}%</b></div></td><td><Toggle on={on} /></td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="cc-g2">
        <Card title="Fallback chain">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {(['claude', 'chatgpt', 'gemini', 'deepseek'] as ModelId[]).map((m, i) => <span key={m} style={{ display: 'contents' }}>{i > 0 && <span className="cc-muted">→</span>}<ModelChip id={m} /></span>)}
          </div>
          <p className="cc-muted" style={{ fontSize: 13 }}>If a provider errors or times out, the next one answers. Customer chats (InboxPilot) stay on {MODELS.claude.provider} only.</p>
        </Card>
        <Card title="Monthly budgets">
          {[['All models', 62, '$2,840 / $4,500'], ['OpenAI', 74, '$1,477 / $2,000'], ['Anthropic', 51, '$511 / $1,000']].map(([n, v, t]) => (
            <div key={String(n)} style={{ display: 'grid', gap: 6, padding: '8px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><b>{n}</b><span className="cc-muted">{t}</span></div><Prog v={Number(v)} /></div>
          ))}
          <Badge tone="grey">Alerts at 80% and a hard stop at 100%.</Badge>
        </Card>
      </div>
    </>
  );
}
