import { Server, Cpu, MemoryStick, HardDrive, ExternalLink } from 'lucide-react';
import { PageHead, Card, Gauge, Badge, Stat } from '@/components/cc/ui';

export const metadata = { title: 'Servers' };

const APPS = [
  ['EasyFounder (web + worker + postgres)', 'os.easyfounder.si', 'Online'],
  ['n8n + postgres', 'n8n.easyfounder.si', 'Online'],
  ['Dokploy panel', ':3000', 'Online'],
  ['Traefik (SSL)', "Let's Encrypt", 'Online'],
  ['Hermes Agent', 'port 8642 (planned)', 'Not installed'],
  ['Rakazo bot runner', '~5 GB images (planned)', 'Not installed'],
];

export default function Servers() {
  return (
    <>
      <PageHead title="Servers" sub="Hostinger VPS running Dokploy. Gauges are sample until the metrics agent is connected." />
      <div className="cc-g4">
        <Stat icon={Server} label="Servers" value="1" tone="grey" />
        <Stat icon={Cpu} label="CPU" value="38%" tone="green" />
        <Stat icon={MemoryStick} label="RAM" value="61%" tone="blue" />
        <Stat icon={HardDrive} label="Disk" value="44%" tone="violet" />
      </div>
      <div className="cc-split-r">
        <Card title="Apps on this server">
          <table className="cc-table">
            <thead><tr><th>App</th><th>Address</th><th>Status</th></tr></thead>
            <tbody>{APPS.map(([a, d, s]) => <tr key={a}><td><b>{a}</b></td><td className="cc-muted">{d}</td><td><Badge tone={s === 'Online' ? 'green' : 'grey'} dot>{s}</Badge></td></tr>)}</tbody>
          </table>
        </Card>
        <Card title="Hostinger VPS" right={<Badge tone="green" dot>Healthy</Badge>}>
          <div style={{ display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap' }}>
            <Gauge v={38} text="38%" label="CPU" color="#3fae5c" /><Gauge v={61} text="61%" label="RAM" color="#3266d6" /><Gauge v={44} text="44%" label="Disk" color="#8b6ef0" />
          </div>
          <hr className="cc-hr" style={{ margin: '14px 0' }} />
          <a className="cc-btn" href="http://189.31.42.82:3000" target="_blank" rel="noreferrer"><ExternalLink />Open Dokploy</a>
        </Card>
      </div>
    </>
  );
}
