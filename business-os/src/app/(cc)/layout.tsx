import { redirect } from 'next/navigation';
import { Search, Bell, ChevronDown, Briefcase } from 'lucide-react';
import { sessionPrincipal } from '@/lib/session';
import { BIZ } from '@/lib/business';
import { allowedBusinesses } from '@/lib/access';
import { Sidebar } from '@/components/cc/Sidebar';
import '@/components/cc/cc.css';

export const dynamic = 'force-dynamic';

// Command Center shell: sidebar + top bar around every new page. Old routes (/app, /settings, /admin, /outreach, /social) keep their own look.
export default async function CCLayout({ children }: { children: React.ReactNode }) {
  const p = await sessionPrincipal();
  if (!p || p.kind !== 'user') redirect('/login');
  const allowed = allowedBusinesses(p);
  const workspaces = BIZ.filter((b) => !allowed || allowed.includes(b.id)).map((b) => ({ id: b.id, name: b.name }));
  const name = p.email.toLowerCase().startsWith('imranhossainalif') ? 'Imran Hossain Alif' : p.email.split('@')[0];
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="cc">
      <Sidebar workspaces={workspaces} user={{ name, email: p.email }} />
      <main className="cc-main">
        <div className="cc-top">
          <label className="cc-search">
            <Search size={18} />
            <input placeholder="Search agents, tasks, workflows…" aria-label="Search" />
            <span className="cc-kbd">⌘K</span>
          </label>
          <div style={{ flex: 1 }} />
          <span className="cc-pill"><Briefcase size={16} />All Workspaces<ChevronDown size={16} /></span>
          <span className="cc-iconbtn" title="Notifications"><Bell size={18} /><span className="cc-ping" /></span>
          <span className="cc-iconbtn" title={p.email} style={{ fontWeight: 700, fontSize: 13 }}>{initials}</span>
        </div>
        {children}
      </main>
    </div>
  );
}
