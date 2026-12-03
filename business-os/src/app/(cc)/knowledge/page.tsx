import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Knowledge Base' };
export default function P() {
  return <ListPage title="Knowledge Base" sub="Documents and websites the agents read before answering." action="Upload" cols={['Source', 'Workspace', 'Type', 'Chunks', 'Status']}
    rows={[['kidscarebd.com (pages + shop)', 'Kids Care BD', 'Website', '412', 'Active'], ['Product list + prices.pdf', 'Kids Care BD', 'PDF', '38', 'Active'], ['LRF sales playbook', 'Local Revenue Flow', 'Doc', '64', 'Active'], ['Itevs service SOPs', 'Itevs Digital', 'Doc', '27', 'Draft'], ['Brand voice guide', 'All', 'Doc', '12', 'Active']]}
    note="InboxPilot knowledge (website, PDFs, FAQ) already lives in Classic → InboxPilot. It moves here when this page is wired." />;
}
