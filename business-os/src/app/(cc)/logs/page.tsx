import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Logs' };
export default function P() {
  return <ListPage title="Logs" sub="Every agent run, model call and automation step." cols={['Time', 'Source', 'Event', 'Duration', 'Status']}
    rows={[['10:24:12', 'Workflow #WR-1042', 'Publish → YouTube Shorts', '2.1s', 'Success'], ['10:22:47', 'Research Agent', 'gpt-4.1 · 3,204 tokens', '6.4s', 'Success'], ['10:19:03', 'Ad Performance Monitor', 'Meta API: token expired', '0.4s', 'Failed'], ['10:15:30', 'Support Agent', 'gemini · 1,120 tokens', '2.9s', 'Success'], ['10:12:08', 'Daily Sync', 'nuport_sync', '14.2s', 'Success']]} />;
}
