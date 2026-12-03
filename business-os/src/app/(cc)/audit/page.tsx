import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Audit Log' };
export default function P() {
  return <ListPage title="Audit Log" sub="Who approved, changed or connected what." cols={['When', 'Who', 'Action', 'Target']}
    rows={[['Dec 3, 10:30', 'Imran', 'Approved', 'Publish Blog Post'], ['Dec 3, 09:12', 'Imran', 'Connected', 'n8n'], ['Dec 2, 22:40', 'Deploy Agent', 'Requested approval', 'Deploy Website'], ['Dec 2, 18:05', 'Imran', 'Changed', 'Domain → os.easyfounder.si']]} />;
}
