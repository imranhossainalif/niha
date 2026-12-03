import Link from 'next/link';
import { ListPage } from '@/components/cc/ListPage';
export const metadata = { title: 'Team' };
export default function P() {
  return (
    <>
      <ListPage title="Team" sub="People who can use the Command Center and which workspaces they see." cols={['Member', 'Role', 'Workspaces', 'Status']}
        rows={[['Imran Hossain Alif', 'Owner', 'All', 'Active']]} note="Users and roles are managed in Admin today; this page will show them live." />
      <div><Link href="/admin" className="cc-btn">Manage users in Admin</Link></div>
    </>
  );
}
