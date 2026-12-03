// One legacy screen (all its tabs, data and forms) shown inside the Command Center shell, without the old sidebar.
// `key` makes React load a fresh frame when the route changes (the legacy page reads its route from the hash once).
export function LegacyFrame({ route, title }: { route: string; title: string }) {
  const src = '/app?embed=1#' + route;
  return (
    <iframe key={src} src={src} title={title}
      style={{ width: '100%', height: 'calc(100vh - 170px)', minHeight: 560, border: '1px solid var(--cc-line)', borderRadius: 16, background: 'var(--cc-panel)', boxShadow: 'var(--cc-sh)' }} />
  );
}

// Every business screen of the old dashboard. Kids Care–style businesses use BTABS, agencies (LRF) use ATABS.
export const BIZ_TABS: [string, string][] = [['briefing', 'Briefing'], ['inbox', 'InboxPilot'], ['engine', 'Growth Engine'], ['ai', 'AI Assistant'], ['marketing', 'Marketing'], ['social', 'Social Media'], ['sales', 'Sales'], ['salesteam', 'Sales Team'], ['attendance', 'Attendance'], ['finance', 'Finance'], ['pl', 'P&L'], ['costing', 'Product costing'], ['spend', 'Daily spend'], ['goals', 'Target & Goal'], ['funnel', 'Funnel'], ['operations', 'Operations'], ['product', 'Product'], ['content', 'Content'], ['team', 'Team'], ['calendar', 'Calendar'], ['settings', 'Settings']];
export const AGENCY_TABS: [string, string][] = [['briefing', 'Briefing'], ['engine', 'Growth Engine'], ['ai', 'AI Assistant'], ['goals', 'Target & Goal'], ['funnel', 'Funnel'], ['outreach', 'Outreach'], ['content', 'Content'], ['social', 'Social Media'], ['pipeline', 'Pipeline'], ['proposals', 'Proposal'], ['clients', 'Clients'], ['onboarding', 'Onboarding'], ['delivery', 'Kaj (Tasks)'], ['reports', 'Result & Report'], ['afinance', 'Payment'], ['marketing', 'Marketing (Ads)'], ['sales', 'Sales'], ['finance', 'Finance'], ['operations', 'Operations'], ['product', 'Product'], ['competitors', 'Competitor'], ['feedback', 'Feedback'], ['playbook', 'Offer & SOP'], ['proof', 'Proof'], ['team', 'Team'], ['calendar', 'Calendar'], ['asettings', 'Agency settings'], ['settings', 'Settings']];
export const tabsForBiz = (id: string) => (id === 'lrf' ? AGENCY_TABS : BIZ_TABS);

// Owner-level screens of the old dashboard (not tied to one business).
export const RECORDS: { id: string; label: string; sub: string; tabs?: [string, string][] }[] = [
  { id: 'overview', label: 'Business Overview', sub: 'Shob business er ek jaygay hishab' },
  { id: 'today', label: 'Today', sub: 'Ajker kaj, due ar taka' },
  { id: 'money', label: 'Money', sub: 'Accounts, transactions, loans, dues, income', tabs: [['overview', 'Overview'], ['accounts', 'Accounts'], ['transactions', 'Transactions'], ['loans', 'Loans'], ['dues', 'Dues'], ['upcoming', 'Upcoming income'], ['reports', 'Reports'], ['review', 'Review']] },
  { id: 'tasks', label: 'Task list', sub: 'Shob business er kaj (classic)' },
  { id: 'goals', label: 'Target & Goal', sub: 'Goals and progress' },
  { id: 'recovery', label: 'Recovery 90', sub: '90-din er plan' },
  { id: 'review', label: 'Weekly review', sub: 'Shoptaher review' },
  { id: 'attention', label: 'Attention', sub: 'Ja ekhoni dekha dorkar' },
  { id: 'ideas', label: 'Idea Book', sub: 'Shob idea' },
  { id: 'issues', label: 'Issues', sub: 'Shomossha ar shomadhan' },
  { id: 'knowledge', label: 'Knowledge Store', sub: 'Docs, notes, playbooks' },
  { id: 'live', label: 'Live report', sub: 'Live sales/report' },
  { id: 'learning', label: 'Learning', sub: 'Shikhar list' },
  { id: 'books', label: 'Books', sub: 'Boi er list' },
  { id: 'search', label: 'Search', sub: 'Shob data te khoja' },
];
