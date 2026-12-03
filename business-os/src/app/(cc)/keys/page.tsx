import Link from 'next/link';
import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'API Keys' };
export default function P() {
  return (
    <>
      <ListPage title="API Keys" sub="Model and tool keys are stored encrypted on the server and never shown again." cols={['Provider', 'Used for', 'Stored in', 'Status']}
        rows={[['Anthropic', 'Claude, InboxPilot', 'Admin → Integrations', 'Active'], ['OpenAI', 'ChatGPT', '—', 'Waiting'], ['Google Gemini', 'Gemini', '—', 'Waiting'], ['xAI', 'Grok', '—', 'Waiting'], ['DeepSeek', 'DeepSeek', '—', 'Waiting'], ['n8n API', 'Workflows', '—', 'Waiting']]}
        note="Keys are entered by you in Admin → Integrations (never pasted into chat)." />
      <div><Link href="/admin" className="cc-btn">Open Admin → Integrations</Link></div>
    </>
  );
}
