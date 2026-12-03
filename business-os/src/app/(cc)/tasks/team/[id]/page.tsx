import { FlowView } from '@/components/cc/agents/FlowView';

export const metadata = { title: 'Team task' };

export default async function TeamTask({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FlowView id={id} />;
}
