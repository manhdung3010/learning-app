import type { ReactNode } from 'react';
import { Card } from './Clay';
import { DecorSticker } from './DecorSticker';

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <Card className="mt-6 space-y-3 text-center">
      <DecorSticker />
      <h1 className="text-2xl font-black">{title}</h1>
      {body && <p className="text-ink-soft">{body}</p>}
      {action && <div className="flex justify-center pt-1">{action}</div>}
    </Card>
  );
}
