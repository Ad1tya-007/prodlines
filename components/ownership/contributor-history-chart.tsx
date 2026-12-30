'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { GitHubStats } from '@/lib/types/github';

export function ContributorHistoryChart({ stats }: { stats: GitHubStats }) {
  const history = stats.contributorHistory ?? [];
  const leaders = stats.contributors.slice(0, 3).map((contributor) => contributor.username);
  const times = [...new Set(history.map((point) => point.createdAt))].sort();
  const rows = times.map((createdAt) => {
    const row: Record<string, string | number> = {
      label: new Date(createdAt).toLocaleDateString(),
    };
    for (const login of leaders) {
      row[login] =
        history.find(
          (point) => point.createdAt === createdAt && point.login === login,
        )?.productionLOC ?? 0;
    }
    return row;
  });

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader>
        <CardTitle>Contributor ownership over time</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length < 2 ? (
          <p className="text-sm text-muted-foreground">
            Sync twice to plot per-contributor production LOC.
          </p>
        ) : (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} width={40} />
                <Tooltip />
                {leaders.map((login, index) => (
                  <Area
                    key={login}
                    type="monotone"
                    dataKey={login}
                    stroke={`var(--chart-${index + 1})`}
                    fill={`var(--chart-${index + 1})`}
                    fillOpacity={0.15}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
