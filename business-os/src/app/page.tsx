import { redirect } from 'next/navigation';

// The Command Center is the main screen now. The old home (KPIs, health, DB counts) lives at /home.
export default function Root() {
  redirect('/dashboard');
}
