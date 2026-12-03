import { Plus, ArrowDown, Users, CalendarDays, Bot, Code2, Rocket, CheckCircle2, Loader2, Clock } from 'lucide-react';
import { PageHead, Card, SBadge, ModelIcon, Badge } from '@/components/cc/ui';
import { TASKS, TASK_STEPS, type ModelId } from '@/components/cc/sample';

export const metadata = { title: 'Tasks' };

export default function Tasks() {
  return (
    <>
      <PageHead title="Tasks" sub="Give one goal; several agents do it step by step, and you approve the end result.">
        <span className="cc-btn dark"><Plus />New Task</span>
      </PageHead>
      <div className="cc-tabs"><button className="on">All Tasks (24)</button><button>In Progress (9)</button><button>Queued (6)</button><button>In Review (4)</button><button>Completed (5)</button></div>
      <div className="cc-split">
        <Card title="All Tasks">
          {TASKS.map((t, i) => (
            <div key={t.id} className={'cc-row' + (i === 0 ? ' sel' : '')}>
              <span className="cc-check" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="cc-row-t">{t.title}</div>
                <div className="cc-row-s" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 3 }}>
                  <span>{t.ws}</span><span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Users size={13} />{t.agents} agents</span>{t.due && <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><CalendarDays size={13} />{t.due}</span>}
                </div>
              </div>
              <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}><SBadge s={t.pri} /><SBadge s={t.status} /></div>
            </div>
          ))}
        </Card>
        <Card title={<div><h2>Design, Build and Deploy Landing Page</h2><div className="cc-row-s" style={{ marginTop: 4 }}>Kids Care BD · created by Imran · Due Dec 5</div></div>} right={<SBadge s="In Progress" />}>
          <div className="cc-muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>MULTI-AGENT WORKFLOW</div>
          <div style={{ display: 'grid' }}>
            {TASK_STEPS.map((s, i) => (
              <div key={s.title}>
                <div className="cc-step">
                  <span className="cc-step-n">{i + 1}</span>
                  <div className="cc-step-box" style={s.status === 'In Progress' ? { borderColor: '#a9bdf0', background: '#f6f8fe' } : undefined}>
                    {s.model ? <ModelIcon id={s.model as ModelId} size={34} /> : <span className="cc-row-ic" style={{ width: 34, height: 34 }}>{i === 2 ? <Code2 size={16} /> : <Rocket size={16} />}</span>}
                    <div style={{ flex: 1 }}><div className="cc-row-t">{s.title}</div><div className="cc-row-s">{s.desc}</div></div>
                    {s.status === 'Completed' ? <CheckCircle2 size={20} color="var(--cc-green)" /> : s.status === 'In Progress' ? <Loader2 size={20} color="var(--cc-blue)" /> : <Clock size={20} className="cc-muted" />}
                  </div>
                </div>
                {i < TASK_STEPS.length - 1 && <div className="cc-arrow"><ArrowDown size={16} /></div>}
              </div>
            ))}
          </div>
          <hr className="cc-hr" style={{ margin: '18px 0' }} />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge tone="amber">Needs approval before deploy</Badge>
            <span className="cc-muted" style={{ fontSize: 13 }}>Output files: landing-v2.zip · copy.md · screenshots (3)</span>
            <span style={{ flex: 1 }} />
            <span className="cc-btn"><Bot />Add Agent Step</span>
            <span className="cc-btn dark">Open Workspace</span>
          </div>
        </Card>
      </div>
    </>
  );
}
