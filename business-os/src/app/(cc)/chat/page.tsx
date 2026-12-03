import { Suspense } from 'react';
import { ChatClient } from '@/components/cc/bots/ChatClient';
import { PageHead } from '@/components/cc/ui';

export const metadata = { title: 'Universal Chat' };

export default function Chat() {
  return (
    <>
      <PageHead title="Universal Chat" sub="Talk to the Brain bot or any bot. Each bot uses the model you set for it (Claude, ChatGPT, DeepSeek, Gemini, Grok…)." demo={false} />
      <Suspense fallback={<div className="cc-empty">Loading…</div>}><ChatClient /></Suspense>
    </>
  );
}
