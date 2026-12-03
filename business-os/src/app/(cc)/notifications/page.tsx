import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Notifications' };
export default function P() {
  return <ListPage title="Notifications" sub="Alerts from agents, automations and servers." cols={['Alert', 'From', 'When', 'Status']}
    rows={[['8 approvals waiting', 'Approvals', '12 min ago', 'Review'], ['Meta token expired', 'Ad Performance Monitor', '2h ago', 'Error'], ['OpenAI budget at 74%', 'AI Gateway', '5h ago', 'Review'], ['Backup finished', 'Worker', '6h ago', 'Success']]} />;
}
