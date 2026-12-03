import { Plus } from 'lucide-react';
import { PageHead, Card, SBadge } from './ui';

// Simple table page used by the pages that are still mostly placeholders in the visual pass.
export function ListPage({ title, sub, action, cols, rows, note }: { title: string; sub: string; action?: string; cols: string[]; rows: string[][]; note?: string }) {
  const statusCol = cols.findIndex((c) => c === 'Status');
  return (
    <>
      <PageHead title={title} sub={sub}>{action && <span className="cc-btn dark"><Plus />{action}</span>}</PageHead>
      <Card>
        <table className="cc-table">
          <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{j === statusCol ? <SBadge s={v} dot /> : j === 0 ? <b>{v}</b> : <span className={j > 1 ? 'cc-muted' : ''}>{v}</span>}</td>)}</tr>)}</tbody>
        </table>
        {note && <div className="cc-empty" style={{ marginTop: 14 }}>{note}</div>}
      </Card>
    </>
  );
}
