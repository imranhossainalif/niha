import { Plus, Zap, CheckCircle2, XCircle, Clock, MoreHorizontal } from 'lucide-react';
import { PageHead, Card, Stat, Toggle, BarChart, SBadge } from '@/components/cc/ui';
import { AUTOMATIONS, AUTO_WEEK } from '@/components/cc/sample';
import { iconFor } from '@/components/cc/icons';

export const metadata = { title: 'Automations' };

export default function Automations() {
  return (
    <>
      <PageHead title="Automations" sub="Scheduled and triggered jobs across every workspace.">
        <span className="cc-btn dark"><Plus />New Automation</span>
      </PageHead>
      <div className="cc-g4">
        <Stat icon={Zap} label="Active" value="12" tone="green" />
        <Stat icon={CheckCircle2} label="Runs (7 days)" value="1,284" tone="blue" />
        <Stat icon={XCircle} label="Failed (7 days)" value="7" tone="red" />
        <Stat icon={Clock} label="Time saved" value="38h" tone="violet" />
      </div>
      <div className="cc-split-r">
        <Card title="All Automations" right={<div className="cc-tabs plain"><button className="on">All</button><button>Active</button><button>Paused</button></div>}>
          <table className="cc-table">
            <thead><tr><th>Automation</th><th>Status</th><th>Last run</th><th>Next run</th><th>On</th><th /></tr></thead>
            <tbody>
              {AUTOMATIONS.map((a) => {
                const Icon = iconFor(a.icon);
                return (
                  <tr key={a.name}>
                    <td><div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><span className="cc-row-ic"><Icon /></span><div><div className="cc-row-t">{a.name}</div><div className="cc-row-s">{a.desc}</div></div></div></td>
                    <td><SBadge s={a.on ? 'Active' : 'Paused'} dot /></td>
                    <td className="cc-muted">{a.last}</td><td className="cc-muted">{a.next}</td>
                    <td><Toggle on={a.on} green /></td><td><MoreHorizontal size={18} className="cc-muted" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <div style={{ display: 'grid', gap: 16 }}>
          <Card title="Runs per day" right={<span className="cc-muted" style={{ fontSize: 13 }}>×100</span>}><BarChart data={AUTO_WEEK} /></Card>
          <Card title="Recent Failures">
            {[['Ad Performance Monitor', 'Meta token expired', '2h ago'], ['Weekly SEO Report', 'Sheet not shared', '1d ago']].map(([n, e, t]) => (
              <div key={n} className="cc-row" style={{ padding: '10px 4px' }}>
                <XCircle size={18} color="var(--cc-red)" />
                <div style={{ flex: 1 }}><div className="cc-row-t" style={{ fontSize: 13.5 }}>{n}</div><div className="cc-row-s">{e}</div></div>
                <span className="cc-row-s">{t}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}
