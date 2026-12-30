'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { GitHubStats } from '@/lib/types/github';

interface OwnershipNode {
  path: string;
  name: string;
  productionLOC: number;
  owners: Array<{ login: string; lines: number; share: number }>;
  children: OwnershipNode[];
  files: Array<{ path: string; linesByLogin: Record<string, number> }>;
}

function isTree(value: unknown): value is OwnershipNode {
  return Boolean(value && typeof value === 'object' && 'children' in value);
}

export function DirectoryMap({ stats }: { stats: GitHubStats }) {
  const tree = isTree(stats.ownershipTree) ? stats.ownershipTree : null;
  const [stack, setStack] = useState<OwnershipNode[]>([]);
  const current = stack.at(-1) ?? tree;

  const rows = useMemo(() => {
    if (!current) return [];
    return [
      ...current.children.map((child) => ({
        key: child.path,
        label: child.name,
        loc: child.productionLOC,
        owner: child.owners[0]?.login ?? '—',
        node: child,
        file: false,
      })),
      ...current.files.map((file) => ({
        key: file.path,
        label: file.path.split('/').at(-1) ?? file.path,
        loc: Object.values(file.linesByLogin).reduce((sum, lines) => sum + lines, 0),
        owner:
          Object.entries(file.linesByLogin).sort((a, b) => b[1] - a[1])[0]?.[0] ??
          '—',
        node: null,
        file: true,
      })),
    ];
  }, [current]);

  if (!tree) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardHeader>
          <CardTitle>Directory ownership</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Sync this repository to build a directory ownership map.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Directory ownership</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            {current?.path || '/'} · {current?.productionLOC.toLocaleString()} LOC
          </p>
        </div>
        {stack.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setStack((value) => value.slice(0, -1))}>
            Up
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No nested paths here.</p>
        ) : (
          rows.map((row) => (
            <button
              key={row.key}
              className="w-full flex items-center justify-between rounded-lg bg-secondary/30 px-3 py-2 text-left"
              onClick={() => {
                if (row.node) setStack((value) => [...value, row.node!]);
              }}>
              <span className="font-mono text-xs truncate">{row.label}</span>
              <span className="text-xs text-muted-foreground">
                {row.owner} · {row.loc.toLocaleString()}
              </span>
            </button>
          ))
        )}
      </CardContent>
    </Card>
  );
}
