import { Play, Save, Plus, Webhook, Sparkles, Image, Film, Globe, Send, CheckCircle2, Loader2, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { PageHead, Card, SBadge, Badge } from '@/components/cc/ui';
import { RUNS } from '@/components/cc/sample';

export const metadata = { title: 'Workflows' };

const NODES = [
  { x: 2, y: 8, t: 'Trigger: New Blog Post', s: 'WordPress webhook', icon: Webhook, st: 'done' },
  { x: 28, y: 8, t: 'Summarize Article', s: 'Claude · key points + hook', icon: Sparkles, st: 'done' },
  { x: 54, y: 8, t: 'Write Video Script', s: 'GPT-4.1 · 60s script', icon: Sparkles, st: 'done' },
  { x: 54, y: 50, t: 'Generate Visuals', s: 'Image model · 6 scenes', icon: Image, st: 'run' },
  { x: 28, y: 50, t: 'Render Video', s: 'Video tool · 1080×1920', icon: Film, st: '' },
  { x: 2, y: 50, t: 'Approval', s: 'Imran approves before post', icon: CheckCircle2, st: '' },
  { x: 28, y: 82, t: 'Publish', s: 'YouTube Shorts + Facebook', icon: Send, st: '' },
  { x: 54, y: 82, t: 'Update Sheet', s: 'Log link + stats', icon: Globe, st: '' },
];
const EDGES: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]];

export default function Workflows() {
  return (
    <>
      <PageHead title="Workflows" sub="Blog to Video Pipeline — visual builder. Runs on n8n (n8n.easyfounder.si).">
        <span className="cc-btn"><Save />Save</span>
        <span className="cc-btn dark"><Play />Run Workflow</span>
      </PageHead>
      <div className="cc-tabs"><button className="on">Editor</button><button>Runs</button><button>Settings</button><button>Versions</button></div>
      <div className="cc-split-r">
        <Card style={{ padding: 10 }}>
          <div className="cc-canvas" style={{ minHeight: 470 }}>
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden>
              {EDGES.map(([a, b]) => {
                const A = NODES[a], B = NODES[b];
                return <line key={a + '-' + b} x1={`${A.x + 13}%`} y1={`${A.y + 7}%`} x2={`${B.x + 13}%`} y2={`${B.y + 7}%`} stroke="#b9bdb5" strokeWidth="2" strokeDasharray="5 5" />;
              })}
            </svg>
            {NODES.map((n) => (
              <div key={n.t} className={'cc-node ' + n.st} style={{ left: n.x + '%', top: n.y + '%' }}>
                <span className="cc-row-ic" style={{ width: 36, height: 36, background: '#fff', border: '1px solid var(--cc-line)' }}><n.icon size={17} /></span>
                <div><b>{n.t}</b><span>{n.s}</span></div>
                {n.st === 'done' && <span className="st"><CheckCircle2 size={20} color="var(--cc-green)" /></span>}
                {n.st === 'run' && <span className="st"><Loader2 size={20} color="var(--cc-blue)" /></span>}
              </div>
            ))}
            <div style={{ position: 'absolute', right: 12, bottom: 12, display: 'flex', gap: 6 }}>
              <span className="cc-btn sm"><ZoomIn /></span><span className="cc-btn sm"><ZoomOut /></span><span className="cc-btn sm"><Maximize2 /></span><span className="cc-btn sm"><Plus />Add node</span>
            </div>
          </div>
        </Card>
        <div style={{ display: 'grid', gap: 16 }}>
          <Card title="Workflow Details">
            {[['Status', <SBadge key="s" s="Active" dot />], ['Trigger', 'New WordPress post'], ['Workspace', 'SaaSplainer'], ['Runs this month', '42'], ['Avg. duration', '4m 32s'], ['Avg. cost', '$0.41'], ['Engine', <Badge key="e" tone="violet">n8n</Badge>]].map(([k, v]) => (
              <div key={String(k)} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', fontSize: 13.5 }}><span className="cc-muted">{k}</span><b>{v}</b></div>
            ))}
          </Card>
          <Card title="Recent Runs">
            <table className="cc-table">
              <tbody>
                {RUNS.map((r) => (
                  <tr key={r.id}><td><b>{r.id}</b><div className="cc-row-s">{r.at}</div></td><td><SBadge s={r.status} /></td><td className="num" style={{ fontSize: 13 }}>{r.dur}<div className="cc-row-s">{r.cost}</div></td></tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </>
  );
}
