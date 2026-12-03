import { Suspense } from 'react';
import { AIHub } from '@/components/cc/bots/AIHub';

export const metadata = { title: 'AI Agents' };

// Universal Chat and AI Agents are one hub; this page opens its agents view.
export default function Agents() {
  return <Suspense fallback={<div className="cc-empty">Loading…</div>}><AIHub view="agents" /></Suspense>;
}
