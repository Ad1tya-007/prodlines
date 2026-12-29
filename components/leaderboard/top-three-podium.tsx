'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { podiumOrder } from '@/lib/leaderboard/ui';
import type { GitHubContributor } from '@/lib/types/github';
import { OwnershipShareBar } from './ownership-share-bar';

interface TopThreePodiumProps {
  contributors: GitHubContributor[];
  onSelect?: (contributor: GitHubContributor) => void;
}

const rankLabel: Record<1 | 2 | 3, string> = {
  1: '1st',
  2: '2nd',
  3: '3rd',
};

export function TopThreePodium({ contributors, onSelect }: TopThreePodiumProps) {
  const order = podiumOrder(contributors);
  if (order.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-4 py-5 border-b border-border/50">
      {order.map(({ contributor, rank }) => {
        const clickable = Boolean(onSelect);
        const content = (
          <>
            <div className="flex items-center justify-between w-full">
              <span
                className={cn(
                  'text-xs font-semibold uppercase tracking-wide',
                  rank === 1 && 'text-amber-500',
                  rank === 2 && 'text-zinc-400',
                  rank === 3 && 'text-amber-700',
                )}>
                {rankLabel[rank]}
              </span>
              <Badge variant="secondary" className="font-mono">
                {contributor.percentShare}%
              </Badge>
            </div>
            <Avatar
              className={cn(
                'ring-2 ring-offset-2 ring-offset-background',
                rank === 1 ? 'h-16 w-16' : 'h-14 w-14',
                rank === 1 && 'ring-amber-500',
                rank === 2 && 'ring-zinc-400',
                rank === 3 && 'ring-amber-700',
              )}>
              <AvatarImage
                src={contributor.avatarUrl}
                alt={contributor.username}
              />
              <AvatarFallback className="bg-secondary text-foreground">
                {contributor.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="text-center min-w-0 w-full">
              <p className="font-medium truncate">
                {contributor.displayName || contributor.username}
              </p>
              <p className="font-mono text-sm text-muted-foreground">
                {contributor.productionLOC.toLocaleString()} LOC
              </p>
            </div>
            <OwnershipShareBar
              percentShare={contributor.percentShare}
              rank={rank}
            />
          </>
        );

        const className = cn(
          'flex flex-col items-center gap-3 rounded-2xl border border-border/50 bg-secondary/30 p-4 transition-all duration-200 hover:rounded-none',
          rank === 1 && 'sm:-mt-2 sm:pb-6 bg-secondary/50',
        );

        if (clickable) {
          return (
            <button
              key={contributor.id}
              type="button"
              onClick={() => onSelect?.(contributor)}
              className={cn(className, 'text-left')}>
              {content}
            </button>
          );
        }

        return (
          <div key={contributor.id} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
