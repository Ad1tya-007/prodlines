'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { GitBranch, GitFork, Lock, Star } from 'lucide-react';
import type { RepoIdentity as RepoIdentityType } from '@/lib/types/github';

interface RepoIdentityProps {
  identity: Partial<RepoIdentityType> & {
    owner: string;
    name: string;
    fullName?: string;
  };
  branch?: string;
}

export function RepoIdentity({ identity, branch }: RepoIdentityProps) {
  const fullName = identity.fullName || `${identity.owner}/${identity.name}`;
  const avatar = identity.ownerAvatar || `https://github.com/${identity.owner}.png`;

  return (
    <div className="flex items-start gap-3 min-w-0">
      <Avatar className="h-10 w-10 shrink-0">
        <AvatarImage src={avatar} alt={identity.owner} />
        <AvatarFallback>{identity.owner.slice(0, 2).toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium truncate">{fullName}</p>
          {identity.private && (
            <Badge variant="outline" className="text-xs">
              <Lock className="h-3 w-3 mr-1" />
              Private
            </Badge>
          )}
          {branch && (
            <Badge variant="outline" className="text-xs">
              <GitBranch className="h-3 w-3 mr-1" />
              {branch}
            </Badge>
          )}
        </div>
        {identity.description && (
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
            {identity.description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-muted-foreground">
          {identity.language && <span>{identity.language}</span>}
          {typeof identity.stars === 'number' && (
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3" />
              {identity.stars}
            </span>
          )}
          {typeof identity.forks === 'number' && (
            <span className="flex items-center gap-1">
              <GitFork className="h-3 w-3" />
              {identity.forks}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
