import { Wallet, TrendingUp, Zap, Coins } from 'lucide-react';
import { PageHead, Card, Stat, Donut, BarChart } from '@/components/cc/ui';
import { COSTS, MODELS, type ModelId } from '@/components/cc/sample';

export const metadata = { title: 'Cost & Usage' };

export default function Usage() {
  const total = COSTS.reduce((a, c) => a + c.usd, 0);
  return (
    <>
      <PageHead title="Cost & Usage" sub="What every model, agent and workspace costs this month." />
      <div className="cc-g4">
        <Stat icon={Wallet} label="This month" value={'$' + total.toLocaleString('en-US')} tone="grey" />
        <Stat icon={TrendingUp} label="vs last month" value="+12%" tone="amber" />
        <Stat icon={Zap} label="Requests" value="84.2k" tone="blue" />
        <Stat icon={Coins} label="Tokens" value="212M" tone="violet" />
      </div>
      <div className="cc-g2">
        <Card title="By model">
          <div style={{ display: 'flex', gap: 22, alignItems: 'center' }}>
            <Donut size={170} parts={COSTS.map((c) => ({ v: c.usd, color: MODELS[c.id as ModelId].color }))} center={<b style={{ fontSize: 20 }}>${total.toLocaleString('en-US')}</b>} />
            <table className="cc-table"><tbody>{COSTS.map((c) => <tr key={c.id}><td><span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 3, background: MODELS[c.id as ModelId].color, marginRight: 8 }} />{c.label}</td><td className="num">${c.usd}</td><td className="num cc-muted">{c.pct}%</td></tr>)}</tbody></table>
          </div>
        </Card>
        <Card title="By workspace" right={<span className="cc-muted" style={{ fontSize: 13 }}>$ ×100</span>}>
          <BarChart data={[{ label: 'Kids Care', v: 9.4 }, { label: 'LRF', v: 6.1 }, { label: 'LSHQ', v: 4.2 }, { label: 'Itevs', v: 3.3 }, { label: 'Personal', v: 2.1 }, { label: 'Other', v: 3.3 }]} />
        </Card>
      </div>
    </>
  );
}
