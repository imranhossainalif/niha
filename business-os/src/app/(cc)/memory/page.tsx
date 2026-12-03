import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Memory' };
export default function P() {
  return <ListPage title="Memory" sub="Facts agents keep between runs: decisions, preferences, brand rules." action="Add memory" cols={['Memory', 'Workspace', 'Added by', 'Updated']}
    rows={[['No health or cure claims for baby food', 'Kids Care BD', 'Imran', 'Nov 30'], ['Label FACT vs HYPOTHESIS in analysis', 'All', 'Imran', 'Nov 12'], ['Outreach tab stays in English', 'Local Revenue Flow', 'Imran', 'Oct 28'], ['Lottery offers need Ministry permission', 'Kids Care BD', 'Research Agent', 'Oct 2']]} />;
}
