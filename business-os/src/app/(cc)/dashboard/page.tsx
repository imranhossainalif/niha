import Link from 'next/link';
import { Bot, ListChecks, Zap, ShieldCheck, Wallet, Plus, Upload, Workflow, Activity, Server as ServerIc, Cpu } from 'lucide-react';
import { PageHead, Card, Stat, LineChart, Gauge, Donut, Toggle, ModelIcon, Badge } from '@/components/cc/ui';
import { ACTIVITY_HOURS, ACTIVITY_SERIES, COSTS, LIVE, TOOLS, MODELS, type ModelId } from '@/components/cc/sample';

export const metadata = { title: 'Command Center' };

export default function Overview() {
  const total = COSTS.reduce((a, c) => a + c.usd, 0);
  return (
    <>
      <PageHead title="Command Center" sub="Everything running across your business, in one place." live>
        <Link href="/tasks" className="cc-btn dark"><Plus />New Task</Link>
      </PageHead>

      <div className="cc-g4" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }}>
        <Stat icon={Bot} label="Active Agents" value="6" tone="green" spark={[3, 4, 3, 5, 4, 6, 5, 7, 6, 8]} />
        <Stat icon={ListChecks} label="Tasks Running" value="24" tone="blue" spark={[4, 6, 5, 7, 9, 8, 10, 9, 12, 11]} />
        <Stat icon={Zap} label="Automations" value="12" tone="violet" spark={[2, 3, 3, 4, 3, 5, 6, 5, 6, 7]} />
        <Stat icon={ShieldCheck} label="Pending Approvals" value="8" tone="amber" />
        <Stat icon={Wallet} label="Monthly AI Cost" value={'$' + total.toLocaleString('en-US')} tone="grey" />
      </div>

      <div className="cc-split-r">
        <Card title="Agent Activity" right={<div className="cc-tabs plain"><button className="on">Daily</button><button>Weekly</button><button>Monthly</button></div>}>
          <LineChart labels={ACTIVITY_HOURS.concat('')} series={[
            { data: ACTIVITY_SERIES.a, color: '#3fae5c' },
            { data: ACTIVITY_SERIES.b, color: '#3266d6' },
            { data: ACTIVITY_SERIES.c, color: '#8b6ef0' },
          ]} />
          <div style={{ display: 'flex', gap: 18, marginTop: 8, fontSize: 13 }} className="cc-muted">
            <span><b style={{ color: '#3fae5c' }}>●</b> Tasks completed</span>
            <span><b style={{ color: '#3266d6' }}>●</b> Agent runs</span>
            <span><b style={{ color: '#8b6ef0' }}>●</b> Automation runs</span>
          </div>
        </Card>
        <Card title="Server Status" right={<Badge tone="green" dot>Healthy</Badge>}>
          <div style={{ display: 'flex', justifyContent: 'space-around', gap: 8, flexWrap: 'wrap' }}>
            <Gauge v={38} text="38%" label="CPU" color="#3fae5c" />
            <Gauge v={61} text="61%" label="RAM" color="#3266d6" />
            <Gauge v={44} text="44%" label="Storage" color="#8b6ef0" />
          </div>
          <hr className="cc-hr" style={{ margin: '14px 0' }} />
          {[
            ['Hostinger VPS · Dokploy', 'Online'], ['EasyFounder (os.easyfounder.si)', 'Online'], ['n8n (n8n.easyfounder.si)', 'Online'], ['Hermes Agent', 'Not installed'],
          ].map(([n, s]) => (
            <div key={n} className="cc-row" style={{ padding: '8px 4px' }}>
              <ServerIc size={16} /><span style={{ flex: 1, fontWeight: 600, fontSize: 13.5 }}>{n}</span>
              <Badge tone={s === 'Online' ? 'green' : 'grey'} dot>{s}</Badge>
            </div>
          ))}
        </Card>
      </div>

      <div className="cc-g3">
        <Card title="Cost Breakdown" right={<span className="cc-muted" style={{ fontSize: 13 }}>This month</span>}>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
            <Donut parts={COSTS.map((c) => ({ v: c.usd, color: MODELS[c.id as ModelId].color }))} center={<div><div style={{ fontSize: 20, fontWeight: 700 }}>${total.toLocaleString('en-US')}</div><div className="cc-muted" style={{ fontSize: 12 }}>Total</div></div>} />
            <div style={{ display: 'grid', gap: 8, flex: 1 }}>
              {COSTS.map((c) => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: MODELS[c.id as ModelId].color }} />
                  <span style={{ flex: 1 }}>{c.label}</span><b>{c.pct}%</b>
                </div>
              ))}
            </div>
          </div>
        </Card>
        <Card title="Model Connections">
          <div style={{ position: 'relative', height: 210 }}>
            <svg viewBox="0 0 300 210" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden>
              {[[40, 30], [150, 18], [260, 30], [30, 150], [270, 150], [150, 190]].map(([x, y], i) => <line key={i} x1="150" y1="105" x2={x} y2={y} stroke="var(--cc-line)" strokeWidth="2" strokeDasharray="4 4" />)}
            </svg>
            {(['chatgpt', 'claude', 'gemini', 'grok', 'deepseek', 'hermes'] as ModelId[]).map((m, i) => {
              const pos = [[13, 14], [50, 8], [87, 14], [10, 71], [90, 71], [50, 90]][i];
              return <div key={m} style={{ position: 'absolute', left: pos[0] + '%', top: pos[1] + '%', transform: 'translate(-50%,-50%)', display: 'grid', justifyItems: 'center', gap: 2, fontSize: 11.5, fontWeight: 600 }}><ModelIcon id={m} size={30} />{MODELS[m].name}</div>;
            })}
            <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)', borderRadius: 14, padding: '10px 14px', fontWeight: 700, fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}><Cpu size={16} />AI Gateway</div>
          </div>
        </Card>
        <Card title="Live Activity" right={<Activity size={18} className="cc-muted" />}>
          {LIVE.map((l) => (
            <div key={l.text} className="cc-row" style={{ alignItems: 'flex-start' }}>
              <span className="cc-row-ic" style={{ width: 34, height: 34 }}>{l.kind === 'agent' ? <Bot size={16} /> : l.kind === 'auto' ? <Zap size={16} /> : <ServerIc size={16} />}</span>
              <div><div style={{ fontWeight: 600, fontSize: 13.5 }}>{l.text}</div><div className="cc-row-s">{l.at}</div></div>
            </div>
          ))}
        </Card>
      </div>

      <div className="cc-g2">
        <Card title="Connected Tools" right={<Link href="/integrations" className="cc-btn sm">Manage</Link>}>
          <div className="cc-g2" style={{ gap: 10 }}>
            {TOOLS.concat([{ name: 'n8n', on: true }, { name: 'Meta (Facebook)', on: true }]).map((t) => (
              <div key={t.name} style={{ display: 'flex', alignItems: 'center', gap: 10, border: '1px solid var(--cc-line)', borderRadius: 12, padding: '10px 12px' }}>
                <span style={{ flex: 1, fontWeight: 600 }}>{t.name}</span><Toggle on={t.on} />
              </div>
            ))}
          </div>
        </Card>
        <Card title="Quick Actions">
          <div className="cc-g2" style={{ gap: 10 }}>
            {[
              { href: '/agents', label: 'Create Agent', icon: Bot },
              { href: '/workflows', label: 'New Workflow', icon: Workflow },
              { href: '/knowledge', label: 'Upload Knowledge', icon: Upload },
              { href: '/chat', label: 'Open Universal Chat', icon: Zap },
            ].map((q) => (
              <Link key={q.href} href={q.href} className="cc-btn" style={{ justifyContent: 'flex-start', padding: '14px 16px' }}><q.icon />{q.label}</Link>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
