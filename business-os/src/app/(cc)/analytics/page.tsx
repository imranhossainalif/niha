import { BarChart3, TrendingUp, Clock, CheckCircle2 } from 'lucide-react';
import { PageHead, Card, Stat, LineChart, BarChart } from '@/components/cc/ui';
export const metadata = { title: 'Analytics' };
export default function P() {
  return (
    <>
      <PageHead title="Analytics" sub="How much work the agents and automations do, and how well." />
      <div className="cc-g4">
        <Stat icon={CheckCircle2} label="Tasks done (30d)" value="412" tone="green" />
        <Stat icon={TrendingUp} label="Success rate" value="91%" tone="blue" />
        <Stat icon={Clock} label="Hours saved" value="146h" tone="violet" />
        <Stat icon={BarChart3} label="Approvals" value="63" tone="amber" />
      </div>
      <div className="cc-split-r">
        <Card title="Tasks completed per week"><LineChart labels={['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']} series={[{ data: [40, 52, 48, 66, 71, 80, 92, 104], color: '#3fae5c' }, { data: [8, 10, 7, 12, 9, 11, 8, 6], color: '#d8434a', width: 2 }]} /></Card>
        <Card title="Tasks by agent"><BarChart data={[{ label: 'Research', v: 120 }, { label: 'Content', v: 96 }, { label: 'Support', v: 88 }, { label: 'Sales', v: 54 }, { label: 'Finance', v: 38 }]} /></Card>
      </div>
    </>
  );
}
