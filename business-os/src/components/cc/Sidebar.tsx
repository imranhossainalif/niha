'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutGrid, MessageSquare, Bot, ListChecks, Workflow, Zap, ShieldCheck, Briefcase, ChevronDown, ChevronRight,
  BookOpen, Brain, FileText, Network, Plug, KeyRound, Server, BarChart3, Wallet, ScrollText, Users, History, Bell,
  Settings, Shield, LayoutDashboard, Megaphone, Target, Home,
} from 'lucide-react';

type Item = { href: string; label: string; icon: React.ComponentType<{ strokeWidth?: number }>; count?: string };
const MAIN: Item[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { href: '/chat', label: 'Universal Chat', icon: MessageSquare },
  { href: '/agents', label: 'AI Agents', icon: Bot },
  { href: '/tasks', label: 'Tasks', icon: ListChecks },
  { href: '/workflows', label: 'Workflows', icon: Workflow },
  { href: '/automations', label: 'Automations', icon: Zap },
  { href: '/approvals', label: 'Approvals', icon: ShieldCheck, count: '8' },
];
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: 'Knowledge', items: [
    { href: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
    { href: '/memory', label: 'Memory', icon: Brain },
    { href: '/prompts', label: 'Prompts', icon: FileText },
  ] },
  { title: 'Infrastructure', items: [
    { href: '/gateway', label: 'AI Gateway', icon: Network },
    { href: '/integrations', label: 'Integrations', icon: Plug },
    { href: '/keys', label: 'API Keys', icon: KeyRound },
    { href: '/servers', label: 'Servers', icon: Server },
  ] },
  { title: 'Insights', items: [
    { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/usage', label: 'Cost & Usage', icon: Wallet },
    { href: '/logs', label: 'Logs', icon: ScrollText },
  ] },
  { title: 'Classic tools', items: [
    { href: '/home', label: 'Classic Home', icon: Home },
    { href: '/app', label: 'Classic Dashboard', icon: LayoutDashboard },
    { href: '/outreach', label: 'Outreach CRM', icon: Target },
    { href: '/social/kidscare', label: 'Social Media', icon: Megaphone },
  ] },
  { title: 'System', items: [
    { href: '/team', label: 'Team', icon: Users },
    { href: '/audit', label: 'Audit Log', icon: History },
    { href: '/notifications', label: 'Notifications', icon: Bell },
    { href: '/settings', label: 'Settings', icon: Settings },
    { href: '/admin', label: 'Admin', icon: Shield },
  ] },
];

export function Mark() {
  return (
    <svg className="cc-brand-mark" viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="11" fill="var(--cc-dark)" />
      <path d="M11 30 L20 9 L29 30 M15 23 H25" fill="none" stroke="var(--cc-dark-fg)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Sidebar({ workspaces, user }: { workspaces: { id: string; name: string }[]; user: { name: string; email: string } }) {
  const path = usePathname() ?? '';
  const [wsOpen, setWsOpen] = useState(true);
  const on = (href: string) => path === href || (href !== '/dashboard' && path.startsWith(href + '/'));
  const nav = (it: Item) => {
    const Icon = it.icon;
    return (
      <Link key={it.href} href={it.href} prefetch={false} className={'cc-nav' + (on(it.href) ? ' on' : '')}>
        <Icon strokeWidth={1.8} />{it.label}{it.count && <span className="cc-count">{it.count}</span>}
      </Link>
    );
  };
  const initials = user.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <aside className="cc-side">
      <Link href="/dashboard" className="cc-brand"><Mark /><div><b>Alif</b><span>Command Center</span></div></Link>
      <div className="cc-sec">Main</div>
      {MAIN.map(nav)}
      <div className="cc-sec">Workspaces</div>
      <button type="button" className={'cc-nav' + (path.startsWith('/workspace') ? ' on' : '')} style={{ border: 0, background: path.startsWith('/workspace') ? undefined : 'transparent', cursor: 'pointer', width: '100%' }} onClick={() => setWsOpen(!wsOpen)}>
        <Briefcase strokeWidth={1.8} />Workspaces
        <span style={{ marginLeft: 'auto', display: 'grid' }}>{wsOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</span>
      </button>
      {wsOpen && (
        <div className="cc-tree">
          {workspaces.map((w) => <Link key={w.id} href={'/workspace/' + w.id} prefetch={false} className={path === '/workspace/' + w.id ? 'on' : ''}>{w.name}</Link>)}
        </div>
      )}
      {SECTIONS.map((s) => (
        <div key={s.title} style={{ display: 'contents' }}>
          <div className="cc-sec">{s.title}</div>
          {s.items.map(nav)}
        </div>
      ))}
      <div className="cc-user" style={{ marginTop: 18 }}>
        <span className="cc-avatar">{initials}</span>
        <div style={{ minWidth: 0 }}>
          <div>{user.name}</div>
          <div className="cc-muted" style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
        </div>
      </div>
    </aside>
  );
}
