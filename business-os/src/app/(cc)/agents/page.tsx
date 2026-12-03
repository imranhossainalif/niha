import { Plus, Filter, MoreHorizontal } from 'lucide-react';
import { PageHead, Card, SBadge, Prog, ModelChip, Stat, Toggle } from '@/components/cc/ui';
import { AGENTS, AGENT_ACTIVITY, MODEL_USAGE, type ModelId } from '@/components/cc/sample';
import { iconFor } from '@/components/cc/icons';
import { BarChart } from '@/components/cc/ui';
import { Bot, Activity, CheckCircle2, Clock } from 'lucide-react';

export const metadata = { title: 'AI Agents' };

export default function Agents() {
  return (
    <>
      <PageHead title="AI Agents" sub="Every agent, its model, its job and how well it is doing.">
        <span className="cc-btn"><Filter />Filter</span>
        <span className="cc-btn dark"><Plus />Create Agent</span>
      </PageHead>
      <div className="cc-g4">
        <Stat icon={Bot} label="Total Agents" value="6" tone="grey" />
        <Stat icon={Activity} label="Working now" value="3" tone="green" />
        <Stat icon={CheckCircle2} label="Avg. success" value="90%" tone="blue" />
        <Stat icon={Clock} label="Tasks this week" value="27" tone="violet" />
      </div>
      <div className="cc-split-r">
        <Card title="Active Agents" right={<div className="cc-tabs plain"><button className="on">All</button><button>Working</button><button>Idle</button></div>}>
          <table className="cc-table">
            <thead><tr><th>Agent</th><th>Model</th><th>Status</th><th>Success</th><th className="num">Tasks</th><th>On</th><th /></tr></thead>
            <tbody>
              {AGENTS.map((a) => {
                const Icon = iconFor(a.icon);
                return (
                  <tr key={a.id}>
                    <td><div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><span className="cc-row-ic"><Icon /></span><div><div className="cc-row-t">{a.name}</div><div className="cc-row-s">{a.desc}</div></div></div></td>
                    <td><ModelChip id={a.model as ModelId} /></td>
                    <td><SBadge s={a.status} dot /></td>
                    <td style={{ minWidth: 120 }}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Prog v={a.success} /><b style={{ fontSize: 13 }}>{a.success}%</b></div></td>
                    <td className="num">{a.tasks}</td>
                    <td><Toggle on={a.status !== 'Idle'} /></td>
                    <td><MoreHorizontal size={18} className="cc-muted" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <div style={{ display: 'grid', gap: 16 }}>
          <Card title="Model Usage" right={<span className="cc-muted" style={{ fontSize: 13 }}>k requests</span>}>
            <BarChart data={MODEL_USAGE} />
          </Card>
          <Card title="Agent Activity">
            {AGENT_ACTIVITY.map((a) => (
              <div key={a.text} className="cc-row" style={{ padding: '10px 4px' }}>
                <span style={{ width: 8, height: 8, borderRadius: 9, background: a.on ? 'var(--cc-green)' : '#b8bcb4' }} />
                <span style={{ flex: 1, fontWeight: 600, fontSize: 13.5 }}>{a.text}</span>
                <span className="cc-row-s">{a.at}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}
