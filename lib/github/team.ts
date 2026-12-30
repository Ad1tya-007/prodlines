import type {
  GitHubContributor,
  GitHubStats,
  TeamRepoSummary,
} from '@/lib/types/github';
import { survivingRatio } from '@/lib/github/half-life';
import { knowledgeRisk } from '@/lib/github/risk';

export function mergeTeamStats(
  entries: Array<{
    stats: GitHubStats;
    summary: TeamRepoSummary;
  }>,
): GitHubStats {
  const byUser = new Map<string, GitHubContributor>();

  for (const entry of entries) {
    for (const contributor of entry.stats.contributors) {
      const existing = byUser.get(contributor.username);
      if (!existing) {
        byUser.set(contributor.username, {
          ...contributor,
          id: contributor.username,
          topFiles: [...(contributor.topFiles ?? [])],
          recentPRs: [...(contributor.recentPRs ?? [])],
        });
        continue;
      }

      existing.productionLOC += contributor.productionLOC;
      existing.commits += contributor.commits;
      existing.additions += contributor.additions;
      existing.survivingRatio = survivingRatio(
        existing.productionLOC,
        existing.additions,
      );
      existing.deletions += contributor.deletions;
      existing.filesTouchedCount += contributor.filesTouchedCount;
      existing.prsMerged += contributor.prsMerged;
      existing.prsClosed += contributor.prsClosed;
      existing.contributions += contributor.contributions;
      existing.recentCommits += contributor.recentCommits;
      existing.recentMergedPrs += contributor.recentMergedPrs;
      existing.avgPrSize = Math.round(
        (existing.avgPrSize + contributor.avgPrSize) / 2,
      );
      existing.avgTimeToMergeHours =
        Math.round(
          ((existing.avgTimeToMergeHours + contributor.avgTimeToMergeHours) /
            2) *
            10,
        ) / 10;
      existing.prMergeRate =
        existing.prsClosed > 0
          ? Math.round((existing.prsMerged / existing.prsClosed) * 1000) / 10
          : 0;
      existing.topFiles = [
        ...new Set([...existing.topFiles, ...(contributor.topFiles ?? [])]),
      ].slice(0, 5);
      existing.recentPRs = [...existing.recentPRs, ...(contributor.recentPRs ?? [])]
        .sort(
          (a, b) =>
            new Date(b.mergedAt).getTime() - new Date(a.mergedAt).getTime(),
        )
        .slice(0, 3);
      if (
        contributor.lastActivityAt &&
        (!existing.lastActivityAt ||
          contributor.lastActivityAt > existing.lastActivityAt)
      ) {
        existing.lastActivityAt = contributor.lastActivityAt;
      }
      if (
        contributor.firstActivityAt &&
        (!existing.firstActivityAt ||
          contributor.firstActivityAt < existing.firstActivityAt)
      ) {
        existing.firstActivityAt = contributor.firstActivityAt;
      }
      if (!existing.displayName && contributor.displayName) {
        existing.displayName = contributor.displayName;
      }
    }
  }

  const productionLOC = [...byUser.values()].reduce(
    (sum, contributor) => sum + contributor.productionLOC,
    0,
  );
  const contributors = [...byUser.values()]
    .map((contributor) => ({
      ...contributor,
      percentShare:
        productionLOC > 0
          ? Math.round((contributor.productionLOC / productionLOC) * 1000) / 10
          : 0,
      survivingRatio: survivingRatio(
        contributor.productionLOC,
        contributor.additions,
      ),
    }))
    .sort((a, b) => b.productionLOC - a.productionLOC);

  const lastSync = entries
    .map((entry) => entry.stats.lastSync)
    .sort()
    .at(-1) ?? new Date().toISOString();

  return {
    productionLOC,
    activeContributors: contributors.length,
    lastSync,
    contributors,
    ownershipSource: 'current-tree',
    teamRepos: entries.map((entry) => entry.summary),
    knowledgeRisk: knowledgeRisk(
      contributors.map((contributor) => ({
        username: contributor.username,
        productionLOC: contributor.productionLOC,
      })),
    ),
  };
}
