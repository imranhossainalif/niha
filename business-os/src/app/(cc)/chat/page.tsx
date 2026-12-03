import { Suspense } from 'react';
import { AIHub } from '@/components/cc/bots/AIHub';

export const metadata = { title: 'Universal Chat' };

// Universal Chat and AI Agents are one hub; this page opens its chat view.
export default function Chat() {
  return <Suspense fallback={<div className="cc-empty">Loading…</div>}><AIHub view="chat" /></Suspense>;
}
