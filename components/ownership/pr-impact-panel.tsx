'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface OpenPull {
  number: number;
  title: string;
  url: string;
  author: string;
}

export function PrImpactPanel({
  owner,
  repo,
  branch,
}: {
  owner: string;
  repo: string;
  branch: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const list = useQuery({
    queryKey: ['open-prs', owner, repo, branch],
    queryFn: async () => {
      const params = new URLSearchParams({ owner, repo, branch });
      const response = await fetch(`/api/github/pr-impact?${params}`);
      if (!response.ok) throw new Error('Failed to load pull requests');
      return response.json() as Promise<{ pulls: OpenPull[] }>;
    },
    enabled: Boolean(owner && repo),
  });

  const impact = useQuery({
    queryKey: ['pr-impact', owner, repo, branch, selected],
    queryFn: async () => {
      const params = new URLSearchParams({
        owner,
        repo,
        branch,
        number: String(selected),
      });
      const response = await fetch(`/api/github/pr-impact?${params}`);
      if (!response.ok) throw new Error('Failed to compute impact');
      return response.json() as Promise<{
        title: string;
        author: string;
        impact: {
          productionLOC: number;
          contributors: Array<{
            username: string;
            percentShare: number;
            delta: number;
          }>;
        };
      }>;
    },
    enabled: selected !== null,
  });

  return (
    <div className="space-y-3">
      {(list.data?.pulls ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No open pull requests targeting this branch.
        </p>
      ) : (
        list.data?.pulls.map((pull) => (
          <button
            key={pull.number}
            className="w-full text-left rounded-lg bg-secondary/30 px-3 py-2"
            onClick={() => setSelected(pull.number)}>
            <span className="text-xs text-muted-foreground">#{pull.number}</span>{' '}
            {pull.title}
          </button>
        ))
      )}
      {impact.data && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-base">
              If #{selected} merges ({impact.data.author})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm">
              Production LOC would be {impact.data.impact.productionLOC.toLocaleString()}
            </p>
            {impact.data.impact.contributors.slice(0, 8).map((contributor) => (
              <div
                key={contributor.username}
                className="flex justify-between text-sm">
                <span>{contributor.username}</span>
                <span className="font-mono">
                  {contributor.percentShare}% ({contributor.delta >= 0 ? '+' : ''}
                  {contributor.delta})
                </span>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
              Clear
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
