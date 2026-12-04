'use client';
// Outreach HQ: the top of the Outreach CRM when it opens inside the Command Center (/workspace/lrf/outreach).
// One look shows the whole funnel, today's work, the monthly goal pace and the last 14 days — every box opens the tab behind it.
import { queues } from '@/lib/outreach/core';
import { paceOf, type Plan } from '@/lib/outreach/plan';
import type { Ctx } from './shared';
import type { Go } from './Goals';

type Tab = Parameters<Go>[0] | 'pipe' | 'dash';
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function HQ({ c, pl, go, onAdd, onImport }: { c: Ctx; pl: Plan; go: (t: Tab, f?: Record<string, string>) => void; onAdd: () => void; onImport: () => void }) {
  const P = c.prospects.filter((p) => p.stage !== 'dnc');
  const prof = (p: (typeof P)[number], f: (x: NonNullable<(typeof P)[number]['profiles']>[number]) => unknown) => (p.profiles || []).some((x) => !!f(x));
  const reached = P.filter((p) => (p.touches || 0) > 0 || prof(p, (x) => x.out || x.msgs));
  const connected = P.filter((p) => prof(p, (x) => x.back));
  const messaged = P.filter((p) => prof(p, (x) => (x.msgs || 0) > 0));
  const replied = P.filter((p) => prof(p, (x) => x.replied) || !!p.last_in);
  const meeting = P.filter((p) => ['meeting', 'meeting_done', 'proposal', 'won'].includes(String(p.sales_stage)));
  const won = P.filter((p) => p.sales_stage === 'won');
  const steps: [string, number, Tab, Record<string, string>?][] = [
    ['Prospects', P.length, 'list'], ['Reached', reached.length, 'list'], ['Connected', connected.length, 'list'],
    ['Messaged', messaged.length, 'list'], ['Replied', replied.length, 'list'], ['Meeting / proposal', meeting.length, 'pipe'], ['Clients', won.length, 'pipe'],
  ];
  const q = queues(c.prospects, c.today, c.settings);
  const today: [string, number, string][] = [
    ['Replies to answer', q.replies.length, 'var(--bad)'], ['Overdue', q.overdue.length, 'var(--bad)'], ['Due today', q.due.length, 'var(--warn)'],
    ['First message', q.first_msg.length, 'var(--info)'], ['Follow-up', q.followup.length, 'var(--info)'], ['Requests pending', q.pending.length, 'var(--muted)'], ['Going cold', q.cooling.length, 'var(--warn)'],
  ];
  const todayTotal = today.slice(0, 5).reduce((a, [, n]) => a + n, 0);
  // last 14 days: touches, messages, replies
  const days = Array.from({ length: 14 }, (_, i) => addDays(c.today, i - 13));
  const per = days.map((d) => { const a = c.activities.filter((x) => x.day === d); return { d, touch: a.length, reply: a.filter((x) => x.type === 'reply').length }; });
  const maxDay = Math.max(1, ...per.map((x) => x.touch));
  const byPf = c.settings.platforms.map((pf) => ({ pf, n: P.filter((p) => (p.profiles || []).some((x) => x.platform === pf.id)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);

  return (
    <div className="or-hq">
      <div className="or-hq-head">
        <div>
          <div className="or-hq-eye">Local Revenue Flow · Outreach HQ</div>
          <h1>Who we reached, who replied, what to do today</h1>
          <p>{P.length} prospects · {c.prospects.filter((p) => p.awaiting).length} waiting for our reply · manual-assisted: nothing is ever sent automatically.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="sm-btn" onClick={onImport}>Import (Sheet / CSV)</button>
          <button className="sm-btn primary" onClick={onAdd} style={{ height: 40, padding: '0 18px' }}>+ Prospect</button>
        </div>
      </div>

      <div className="or-funnel">
        {steps.map(([l, n, t], i) => (
          <button key={l} className="or-fstep" onClick={() => go(t)}>
            <span className="or-fl">{l}</span>
            <b>{n}</b>
            {i > 0 && <span className="or-fr">{steps[i - 1][1] ? Math.round((n / steps[i - 1][1]) * 100) + '%' : '—'}</span>}
            <i style={{ width: (P.length ? Math.max(4, (n / P.length) * 100) : 0) + '%' }} />
          </button>
        ))}
      </div>

      <div className="or-hq-grid">
        <section className="or-hq-card">
          <div className="or-hq-ch"><h3>Today</h3><span>{todayTotal} to do</span><button className="sm-btn sm" onClick={() => go('queue')}>Open Today</button></div>
          <div className="or-today">
            {today.map(([l, n, col]) => (
              <button key={l} className={'or-tq' + (n ? '' : ' zero')} onClick={() => go('queue')}><i style={{ background: col }} /><span>{l}</span><b>{n}</b></button>
            ))}
          </div>
        </section>

        <section className="or-hq-card">
          <div className="or-hq-ch"><h3>Monthly goal</h3><span>{pl.active ? `${pl.goal.clients} clients · ${pl.wdLeft} workdays left` : 'not set'}</span><button className="sm-btn sm" onClick={() => go('goal')}>{pl.active ? 'Plan' : 'Set goal'}</button></div>
          {pl.active ? (
            <div className="or-pace">
              {pl.steps.map((st) => {
                const pc = paceOf(st);
                return (
                  <div key={st.key}>
                    <div className="or-pace-l"><span>{st.label}</span><b>{st.done}/{st.need}</b></div>
                    <div className={'or-meter' + (pc === 'behind' ? ' bad' : pc === 'slow' ? ' warn' : '')}><i style={{ width: Math.min(100, st.need ? (st.done / st.need) * 100 : 0) + '%' }} /></div>
                  </div>
                );
              })}
              <div className="muted xs">Needed today: {pl.daily.reach} new people · {pl.daily.connect} requests · {pl.daily.msg} messages</div>
            </div>
          ) : <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>Set how many clients you want this month — the plan works back through the funnel to daily requests, messages and follow-ups.</div>}
        </section>

        <section className="or-hq-card">
          <div className="or-hq-ch"><h3>Last 14 days</h3><span>{per.reduce((a, x) => a + x.touch, 0)} actions · {per.reduce((a, x) => a + x.reply, 0)} replies</span><button className="sm-btn sm" onClick={() => go('report')}>Report</button></div>
          <div className="or-days">
            {per.map((x) => (
              <div key={x.d} title={`${x.d}: ${x.touch} actions, ${x.reply} replies`}>
                <i style={{ height: (x.touch / maxDay) * 100 + '%' }} />
                {x.reply > 0 && <em style={{ height: (x.reply / maxDay) * 100 + '%' }} />}
                <span>{x.d.slice(8)}</span>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {byPf.length === 0 ? <span className="muted xs">No profiles yet.</span> : byPf.map((x) => <span key={x.pf.id} className="or-pf" style={{ background: x.pf.color }}>{x.pf.label} · {x.n}</span>)}
          </div>
        </section>
      </div>
    </div>
  );
}
