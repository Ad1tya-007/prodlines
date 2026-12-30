'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { GitHubStats } from '@/lib/types/github';

export function CodeownersDriftPanel({ stats }: { stats: GitHubStats }) {
  const drift = stats.codeownersDrift;
  if (!drift) {
    return (
      <p className="text-sm text-muted-foreground">
        Sync to compare CODEOWNERS with blame ownership.
      </p>
    );
  }
  if (!drift.present) {
    return (
      <p className="text-sm text-muted-foreground">
        No CODEOWNERS file found on this branch.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {drift.rules} rules · {drift.filesChecked} files checked ·{' '}
        {drift.mismatches.length} mismatches
      </p>
      {drift.mismatches.length === 0 ? (
        <p className="text-sm">Declared owners match the top blame owner.</p>
      ) : (
        drift.mismatches.map((item) => (
          <Card key={item.path} className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-mono">{item.path}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              CODEOWNERS: {item.declared.join(', ') || 'none'} · blame:{' '}
              {item.topOwner ?? 'unknown'}
            </CardContent>
          </Card>
        ))
      )}
      {drift.unowned.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Unowned paths: {drift.unowned.slice(0, 8).join(', ')}
        </p>
      )}
    </div>
  );
}
