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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { GitHubStatsSnapshot } from '@/lib/types/github';
import { hasTrendHistory, snapshotChartRows } from '@/lib/leaderboard/ui';

interface SnapshotTrendChartsProps {
  snapshots?: GitHubStatsSnapshot[];
}

const charts = [
  {
    key: 'productionLOC' as const,
    title: 'Production LOC',
    color: 'var(--chart-1)',
  },
  {
    key: 'activeContributors' as const,
    title: 'Active contributors',
    color: 'var(--chart-2)',
  },
  {
    key: 'mergedPrsCount' as const,
    title: 'Merged PRs',
    color: 'var(--chart-3)',
  },
];

export function SnapshotTrendCharts({ snapshots }: SnapshotTrendChartsProps) {
  const rows = snapshotChartRows(snapshots ?? []);
  const ready = hasTrendHistory(snapshots);

  return (
    <Card className="hover-card bg-card/50 border-border/50">
      <CardHeader>
        <CardTitle>Sync trends</CardTitle>
        <CardDescription>
          Production LOC, contributors, and merged PRs across saved snapshots
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!ready ? (
          <p className="text-sm text-muted-foreground">
            Sync at least twice to plot snapshot history. The latest totals are
            stored after every successful sync.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {charts.map((chart) => (
              <div key={chart.key} className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  {chart.title}
                </p>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={rows}>
                      <CartesianGrid
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                        width={40}
                      />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--card)',
                          border: '1px solid var(--border)',
                          borderRadius: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey={chart.key}
                        stroke={chart.color}
                        fill={chart.color}
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
