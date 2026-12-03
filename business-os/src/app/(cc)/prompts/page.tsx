import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Prompts' };
export default function P() {
  return <ListPage title="Prompts" sub="Saved prompts and templates, usable with / in Universal Chat." action="New prompt" cols={['Prompt', 'Used by', 'Model', 'Uses']}
    rows={[['/content-plan — 4-week social plan', 'Content Agent', 'Claude', '42'], ['/ad-angles — 5 ad angles from evidence', 'Research Agent', 'GPT-4.1', '18'], ['/cold-email — first touch, local SEO', 'Sales Agent', 'Grok', '31'], ['/weekly-report — KPI summary', 'Finance Agent', 'DeepSeek', '9']]} />;
}
