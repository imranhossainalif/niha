'use client';
// Browser helpers for the bot pages. All calls go to our own /api/bots/* (the bot server key stays on the server).
import { useCallback, useEffect, useState } from 'react';

export type Bot = { id: string; name: string; space: string };
export type BotsState = { connected: boolean; url: string; brain: string; reason?: string; message?: string; icons?: Record<string, string>; bots: Bot[] };
export type Team = { id: string; name: string; members: string[]; goal?: string; business?: string | null };
export type Task = {
  id: string; rakazo_id: string; bot_id: string; bot_name: string; team?: string | null; input: string;
  status: 'working' | 'needs_input' | 'completed' | 'failed' | 'cancelled'; output: string; question: string | null; error: string | null;
  created_at: string; updated_at: string; business?: string | null; module?: string | null;
};

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers || {}) }, cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: { message?: string } }).error?.message || 'Request failed (' + r.status + ')');
  return j as T;
}
export const api = {
  bots: () => req<BotsState>('/api/bots'),
  teams: (ensure = false) => req<{ teams: Team[] }>('/api/bots/teams' + (ensure ? '?ensure=1' : '')).then((j) => j.teams),
  saveTeam: (t: Omit<Team, 'id'> & { id?: string }) => req<Team>('/api/bots/teams', { method: 'POST', body: JSON.stringify(t) }),
  deleteTeam: (id: string) => req('/api/bots/teams?id=' + encodeURIComponent(id), { method: 'DELETE' }),
  tasks: () => req<{ tasks: Task[] }>('/api/bots/tasks').then((j) => j.tasks),
  startTask: (b: { bot?: string; team?: string; text: string; business?: string; module?: string }) => req<Task>('/api/bots/tasks', { method: 'POST', body: JSON.stringify(b) }),
  setIcon: (bot: string, icon: string) => req('/api/bots/profiles', { method: 'POST', body: JSON.stringify({ bot, icon }) }),
  reply: (task: string, text: string) => req('/api/bots/tasks', { method: 'POST', body: JSON.stringify({ task, text }) }),
};

/** Load once, reload on demand or every `everyMs`. */
export function useLoad<T>(fn: () => Promise<T>, everyMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => fn().then((d) => { setData(d); setError(null); }).catch((e) => setError(String(e.message || e))), [fn]);
  useEffect(() => {
    reload();
    if (!everyMs) return;
    const t = setInterval(reload, everyMs);
    return () => clearInterval(t);
  }, [reload, everyMs]);
  return { data, error, reload };
}

export const STATUS_LABEL: Record<Task['status'], string> = {
  working: 'In Progress', needs_input: 'Review', completed: 'Completed', failed: 'Failed', cancelled: 'Paused',
};
export const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago';
};
