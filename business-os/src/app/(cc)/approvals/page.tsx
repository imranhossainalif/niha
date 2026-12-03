import { Check, X, Eye, Clock, FileCode2, MessageSquare } from 'lucide-react';
import { PageHead, Card, SBadge, Badge } from '@/components/cc/ui';
import { APPROVALS, CHANGED_FILES } from '@/components/cc/sample';
import { iconFor } from '@/components/cc/icons';

export const metadata = { title: 'Approvals' };

export default function Approvals() {
  return (
    <>
      <PageHead title="Approvals" sub="Anything an agent wants to publish, deploy, send or spend waits here for you." />
      <div className="cc-tabs"><button className="on">Pending (8)</button><button>Approved</button><button>Rejected</button><button>All</button></div>
      <div className="cc-split">
        <Card title="Pending Approvals" right={<span className="cc-btn sm">Approve all low</span>}>
          {APPROVALS.map((a, i) => {
            const Icon = iconFor(a.icon);
            return (
              <div key={a.title} className={'cc-row' + (i === 0 ? ' sel' : '')}>
                <span className="cc-row-ic"><Icon /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="cc-row-t">{a.title}</div>
                  <div className="cc-row-s">{a.desc}</div>
                  <div className="cc-row-s" style={{ marginTop: 3, display: 'flex', gap: 10 }}><span>{a.ws}</span><span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Clock size={12} />{a.at}</span></div>
                </div>
                <SBadge s={a.pri} />
              </div>
            );
          })}
        </Card>
        <Card title={<div><h2>Deploy Website to Live Server</h2><div className="cc-row-s" style={{ marginTop: 4 }}>Local Revenue Flow · requested by Deploy Agent · 12 min ago</div></div>} right={<SBadge s="High" />}>
          <div className="cc-g3" style={{ gap: 10, marginBottom: 16 }}>
            {[['Environment', 'Production'], ['Branch', 'main'], ['Build', 'Passed']].map(([k, v]) => (
              <div key={k} style={{ background: 'var(--cc-soft)', borderRadius: 12, padding: '10px 12px' }}><div className="cc-row-s">{k}</div><b>{v}</b></div>
            ))}
          </div>
          <div className="cc-muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>CHANGED FILES</div>
          {CHANGED_FILES.map((f) => (
            <div key={f.f} className="cc-row" style={{ padding: '9px 4px' }}>
              <FileCode2 size={17} className="cc-muted" /><span style={{ flex: 1, fontFamily: 'ui-monospace, monospace', fontSize: 13 }}>{f.f}</span>
              <span className="cc-add">+{f.a}</span>{f.d > 0 && <span className="cc-del">−{f.d}</span>}
            </div>
          ))}
          <div style={{ background: 'var(--cc-soft)', borderRadius: 12, padding: 14, marginTop: 14, fontSize: 13.5, lineHeight: 1.55 }}>
            <b>Agent summary.</b> New hero section and tracking script; Lighthouse 92 → 95 on staging. Rollback: the previous build stays available for 7 days.
          </div>
          <label className="cc-compose" style={{ marginTop: 14, boxShadow: 'none' }}><MessageSquare size={17} className="cc-muted" /><input placeholder="Add a note for the agent (optional)" /></label>
          <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            <span className="cc-btn"><Eye />Preview</span>
            <span style={{ flex: 1 }} />
            <span className="cc-btn" style={{ color: 'var(--cc-red)' }}><X />Reject</span>
            <span className="cc-btn">Request changes</span>
            <span className="cc-btn dark"><Check />Approve &amp; Deploy</span>
          </div>
          <div style={{ marginTop: 12 }}><Badge tone="grey">Nothing goes live until you approve.</Badge></div>
        </Card>
      </div>
    </>
  );
}
