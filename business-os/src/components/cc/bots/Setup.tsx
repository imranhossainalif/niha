'use client';
import { ExternalLink, AlertTriangle } from 'lucide-react';
import type { BotsState } from './api';

/** Shown when the Command Center can't reach the bot server yet. */
export function Setup({ s }: { s: BotsState }) {
  return (
    <section className="cc-card" style={{ borderColor: '#f0d49a', background: 'var(--cc-amber-soft)' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <AlertTriangle size={22} color="var(--cc-amber)" style={{ flex: 'none', marginTop: 2 }} />
        <div style={{ display: 'grid', gap: 8 }}>
          <b style={{ fontSize: 16 }}>{s.reason === 'not_configured' ? 'Bot server ekhono connect kora hoy nai' : 'Bot server theke uttor ashche na'}</b>
          {s.message && <div className="cc-row-s">{s.message}</div>}
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, fontSize: 14 }}>
            <li><a href={s.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{s.url}</a> e login korun (prothom bar hole account khulun).</li>
            <li>Sekhane <b>Settings → Models</b> e Claude / ChatGPT / DeepSeek / Gemini / Grok connect korun (API key ba login).</li>
            <li><b>Settings → API keys → Create key</b> — key ta copy korun.</li>
            <li>EasyFounder <a href="/admin" style={{ textDecoration: 'underline' }}>Admin → Integrations</a> → "AI bots (Rakazo)" → <b>Bot server API key</b> e paste kore Save.</li>
          </ol>
          <div><a className="cc-btn sm" href={s.url} target="_blank" rel="noreferrer"><ExternalLink />Open bot server</a></div>
        </div>
      </div>
    </section>
  );
}
