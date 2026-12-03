import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LayoutDashboard, Megaphone, Bot, ListChecks, Zap, BookOpen } from 'lucide-react';
import { BIZ } from '@/lib/business';
import { PageHead, Card, Stat, SBadge, ModelChip } from '@/components/cc/ui';
import { AGENTS, TASKS, AUTOMATIONS, type ModelId } from '@/components/cc/sample';

export default async function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = BIZ.find((x) => x.id === id);
  if (!b) notFound();
  const tasks = TASKS.filter((t) => t.ws === b.name);
  return (
    <>
      <PageHead title={b.name} sub="Workspace: its agents, tasks, automations and knowledge. Old tabs stay one click away.">
        <Link href={'/app#biz:' + b.id} className="cc-btn"><LayoutDashboard />Classic tabs</Link>
        <Link href={'/social/' + b.id} className="cc-btn"><Megaphone />Social Media</Link>
      </PageHead>
      <div className="cc-g4">
        <Stat icon={Bot} label="Agents" value="3" tone="green" />
        <Stat icon={ListChecks} label="Open tasks" value={String(tasks.length || 2)} tone="blue" />
        <Stat icon={Zap} label="Automations" value="4" tone="violet" />
        <Stat icon={BookOpen} label="Knowledge docs" value="18" tone="grey" />
      </div>
      <div className="cc-g2">
        <Card title="Agents here">
          {AGENTS.slice(0, 3).map((a) => (
            <div key={a.id} className="cc-row"><div style={{ flex: 1 }}><div className="cc-row-t">{a.name}</div><div className="cc-row-s">{a.desc}</div></div><ModelChip id={a.model as ModelId} /><SBadge s={a.status} /></div>
          ))}
        </Card>
        <Card title="Tasks">
          {(tasks.length ? tasks : TASKS.slice(0, 2)).map((t) => (
            <div key={t.id} className="cc-row"><span className="cc-check" /><div style={{ flex: 1 }} className="cc-row-t">{t.title}</div><SBadge s={t.status} /></div>
          ))}
        </Card>
      </div>
      <Card title="Automations">
        <div className="cc-g2" style={{ gap: 10 }}>
          {AUTOMATIONS.slice(0, 4).map((a) => <div key={a.name} style={{ border: '1px solid var(--cc-line)', borderRadius: 12, padding: 12 }}><b>{a.name}</b><div className="cc-row-s">{a.desc}</div></div>)}
        </div>
      </Card>
    </>
  );
}
