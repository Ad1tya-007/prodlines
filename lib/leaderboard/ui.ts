import type { GitHubContributor, GitHubStatsSnapshot } from '@/lib/types/github';

export function shareBarWidth(percentShare: number): number {
  if (!Number.isFinite(percentShare) || percentShare <= 0) return 0;
  return Math.min(100, Math.round(percentShare * 10) / 10);
}

export function productionLeaders(
  contributors: GitHubContributor[],
): GitHubContributor[] {
  return [...contributors].sort((a, b) => b.productionLOC - a.productionLOC);
}

export function topThreeByProductionLOC(
  contributors: GitHubContributor[],
): GitHubContributor[] {
  return productionLeaders(contributors).slice(0, 3);
}

/** Visual podium order: 2nd, 1st, 3rd. Missing ranks are omitted. */
export function podiumOrder(
  topThree: GitHubContributor[],
): Array<{ contributor: GitHubContributor; rank: 1 | 2 | 3 }> {
  const ranked = topThree.slice(0, 3).map((contributor, index) => ({
    contributor,
    rank: (index + 1) as 1 | 2 | 3,
  }));
  const first = ranked.find((entry) => entry.rank === 1);
  const second = ranked.find((entry) => entry.rank === 2);
  const third = ranked.find((entry) => entry.rank === 3);
  return [second, first, third].filter(
    (entry): entry is { contributor: GitHubContributor; rank: 1 | 2 | 3 } =>
      Boolean(entry),
  );
}

export function remainingAfterPodium(
  contributors: GitHubContributor[],
  podium: GitHubContributor[],
): GitHubContributor[] {
  const podiumIds = new Set(podium.map((contributor) => contributor.id));
  return contributors.filter((contributor) => !podiumIds.has(contributor.id));
}

export function snapshotChartRows(snapshots: GitHubStatsSnapshot[]) {
  return [...snapshots]
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )
    .map((snapshot) => ({
      createdAt: snapshot.createdAt,
      label: formatSnapshotLabel(snapshot.createdAt),
      productionLOC: snapshot.productionLOC,
      activeContributors: snapshot.activeContributors,
      mergedPrsCount: snapshot.mergedPrsCount,
    }));
}

export function formatSnapshotLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function hasTrendHistory(snapshots: GitHubStatsSnapshot[] | undefined) {
  return (snapshots?.length ?? 0) >= 2;
}
