'use client';

import { cn } from '@/lib/utils';
import { shareBarWidth } from '@/lib/leaderboard/ui';

interface OwnershipShareBarProps {
  percentShare: number;
  rank?: number;
  className?: string;
}

export function OwnershipShareBar({
  percentShare,
  rank,
  className,
}: OwnershipShareBarProps) {
  const width = shareBarWidth(percentShare);

  return (
    <div
      className={cn('w-full', className)}
      title={`${percentShare}% ownership`}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            rank === 1 && 'bg-amber-500',
            rank === 2 && 'bg-zinc-400',
            rank === 3 && 'bg-amber-700',
            (!rank || rank > 3) && 'bg-accent',
          )}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
