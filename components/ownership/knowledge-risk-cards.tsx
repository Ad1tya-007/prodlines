'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { GitHubStats } from '@/lib/types/github';

export function KnowledgeRiskCards({ stats }: { stats: GitHubStats }) {
  const risk = stats.knowledgeRisk;
  if (!risk) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Bus factor</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{risk.busFactor}</p>
          <p className="text-xs text-muted-foreground">
            People who cover 50% of production lines
          </p>
        </CardContent>
      </Card>
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Concentration</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{risk.herfindahl.toFixed(3)}</p>
          <p className="text-xs text-muted-foreground">
            Herfindahl index (higher means more concentrated)
          </p>
        </CardContent>
      </Card>
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Sole-owner folders</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{risk.soleOwnerDirectories.length}</p>
          <p className="text-xs text-muted-foreground truncate">
            {risk.soleOwnerDirectories.slice(0, 3).join(', ') || 'None in blamed tree'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
