import { Plus, Paperclip, Mic, ArrowUp, Search, MessageSquare, Copy, RefreshCw, ThumbsUp, Sparkles } from 'lucide-react';
import { PageHead, Card, ModelIcon, ModelChip } from '@/components/cc/ui';
import { CHATS, MODELS, type ModelId } from '@/components/cc/sample';

export const metadata = { title: 'Universal Chat' };

export default function Chat() {
  const models: ModelId[] = ['chatgpt', 'claude', 'gemini', 'grok', 'deepseek', 'hermes'];
  return (
    <>
      <PageHead title="Universal Chat" sub="One chat, every model. Switch model per message or compare side by side." />
      <div style={{ display: 'grid', gridTemplateColumns: '260px minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
        <Card>
          <button className="cc-btn dark" style={{ width: '100%', justifyContent: 'center' }}><Plus />New Chat</button>
          <label className="cc-search" style={{ boxShadow: 'none', marginTop: 12, padding: '8px 12px' }}><Search size={16} /><input placeholder="Search chats" /></label>
          <div className="cc-sec" style={{ paddingLeft: 4 }}>Recent</div>
          {CHATS.map((c, i) => (
            <div key={c} className={'cc-nav' + (i === 0 ? ' on' : '')} style={{ fontSize: 13.5 }}><MessageSquare strokeWidth={1.8} />{c}</div>
          ))}
        </Card>
        <Card style={{ display: 'grid', gap: 18, minHeight: 640, alignContent: 'space-between' }}>
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {models.map((m, i) => (
                <span key={m} className="cc-model" style={i === 1 ? { background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)', borderColor: 'var(--cc-dark)' } : undefined}><ModelIcon id={m} />{MODELS[m].name}</span>
              ))}
              <span className="cc-model" style={{ marginLeft: 'auto' }}><Sparkles size={16} />Compare</span>
            </div>
            <div className="cc-chat-msg" style={{ justifyContent: 'flex-end' }}>
              <div className="cc-bubble">Kids Care BD er jonno December er ekta 4-week content plan banao. Winter + baby food angle.</div>
            </div>
            <div className="cc-chat-msg">
              <ModelIcon id="claude" size={34} />
              <div style={{ flex: 1, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b>Claude</b><span className="cc-muted" style={{ fontSize: 12.5 }}>· Workspace: Kids Care BD · Knowledge: on</span></div>
                <div className="cc-answer">
                  <b>Week 1 — Winter care basics.</b> 3 reels on warm meal routines, 1 carousel "shitkale babyr khabar", 1 FAQ story.<br />
                  <b>Week 2 — Ingredient spotlight.</b> Show each ingredient; no health or cure claims (brand rule).<br />
                  <b>Week 3 — Mom stories.</b> Real reviews only, with permission.<br />
                  <b>Week 4 — Offer recap.</b> Only offers that already exist in the price list.
                  <div className="cc-muted" style={{ fontSize: 12.5, marginTop: 8 }}>FACT: last 30 days reels got more reach than photos. HYPOTHESIS: winter angle lifts saves.</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }} className="cc-muted">
                  <span className="cc-btn sm"><Copy />Copy</span><span className="cc-btn sm"><RefreshCw />Regenerate</span><span className="cc-btn sm"><ThumbsUp />Good</span><span className="cc-btn sm">Send to Task</span>
                </div>
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            <div className="cc-compose">
              <Paperclip size={18} className="cc-muted" />
              <input placeholder="Message any model… (@agent to hand off, / for prompts)" />
              <ModelChip id="claude" />
              <Mic size={18} className="cc-muted" />
              <button className="cc-send" aria-label="Send"><ArrowUp size={18} /></button>
            </div>
            <div className="cc-muted" style={{ fontSize: 12, textAlign: 'center' }}>Models run through the AI Gateway. Keys are set in Infrastructure → API Keys.</div>
          </div>
        </Card>
      </div>
    </>
  );
}
