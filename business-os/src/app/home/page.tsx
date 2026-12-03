import { redirect } from 'next/navigation';

// The old home page was folded into the Command Center (Overview + Workspaces + Records).
export default function Home() {
  redirect('/dashboard');
}
