import type { GitHubStats, GitHubStatsSnapshot } from '@/lib/types/github';

const MAX_SNAPSHOTS = 30;
const publicSnapshots = new Map<string, GitHubStatsSnapshot[]>();

function snapshotKey(owner: string, repo: string, branch: string) {
  return `${owner}/${repo}@${branch}`.toLowerCase();
}

export function readPublicSnapshots(
  owner: string,
  repo: string,
  branch: string,
): GitHubStatsSnapshot[] {
  return publicSnapshots.get(snapshotKey(owner, repo, branch)) ?? [];
}

export function recordPublicSnapshot(
  owner: string,
  repo: string,
  branch: string,
  stats: GitHubStats,
): GitHubStatsSnapshot[] {
  const key = snapshotKey(owner, repo, branch);
  const next: GitHubStatsSnapshot = {
    createdAt: stats.lastSync,
    productionLOC: stats.productionLOC,
    activeContributors: stats.activeContributors,
    mergedPrsCount: stats.contributors.reduce(
      (sum, contributor) => sum + contributor.recentMergedPrs,
      0,
    ),
  };
  const history = [...(publicSnapshots.get(key) ?? []), next].slice(
    -MAX_SNAPSHOTS,
  );
  publicSnapshots.set(key, history);
  return history;
}
