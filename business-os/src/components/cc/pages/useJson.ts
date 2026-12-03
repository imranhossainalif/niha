'use client';
import { useCallback, useEffect, useState } from 'react';

/** GET a JSON endpoint, reload every `everyMs` (0 = once). */
export function useJson<T>(url: string, everyMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || 'HTTP ' + r.status);
      setData(j); setError(null);
    } catch (e) { setError(String((e as Error).message)); }
  }, [url]);
  useEffect(() => { load(); if (!everyMs) return; const t = setInterval(load, everyMs); return () => clearInterval(t); }, [load, everyMs]);
  return { data, error, load };
}

export async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: { message?: string } }).error?.message || 'HTTP ' + r.status);
  return j;
}

export const ago = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago';
};
