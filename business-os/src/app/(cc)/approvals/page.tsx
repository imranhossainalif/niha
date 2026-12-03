import { TasksClient } from '@/components/cc/bots/TasksClient';

export const metadata = { title: 'Approvals' };

export default function Approvals() {
  return <TasksClient initialFilter="Needs answer" title="Approvals" sub="Bots that stopped to ask you something. Answer here; publish/pay/deploy approvals are on the bot server." />;
}
