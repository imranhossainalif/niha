'use client';
import { useState } from 'react';
import { TeamTasks } from './TeamTasks';
import { TasksClient } from '@/components/cc/bots/TasksClient';

/** Tasks page: multi-agent team tasks (new) and single bot tasks (Rakazo). */
export function TasksHome() {
  const [tab, setTab] = useState<'team' | 'bot'>('team');
  return (
    <>
      <div className="cc-tabs" style={{ width: 'fit-content' }}>
        <button className={tab === 'team' ? 'on' : ''} onClick={() => setTab('team')}>Team tasks (multi-agent)</button>
        <button className={tab === 'bot' ? 'on' : ''} onClick={() => setTab('bot')}>Bot tasks</button>
      </div>
      {tab === 'team' ? <><div className="cc-head"><div><h1>Team tasks</h1><p>Ek kaj, onek agent — protita agent tar nijer model e.</p></div></div><TeamTasks /></> : <TasksClient />}
    </>
  );
}
