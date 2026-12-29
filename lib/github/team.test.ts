import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { GitHubContributor, GitHubStats } from '../types/github.ts';
import { mergeTeamStats } from './team.ts';

function contributor(
  username: string,
  productionLOC: number,
): GitHubContributor {
  return {
    id: username,
    username,
    avatarUrl: `https://github.com/${username}.png`,
    productionLOC,
    percentShare: 100,
    commits: 2,
    additions: productionLOC,
    deletions: 0,
    filesTouchedCount: 1,
    prsMerged: 1,
    prsClosed: 1,
    prMergeRate: 100,
    avgPrSize: 10,
    avgTimeToMergeHours: 2,
    lastActivityAt: '2026-01-02T00:00:00.000Z',
    firstActivityAt: '2026-01-01T00:00:00.000Z',
    recentCommits: 1,
    recentMergedPrs: 1,
    contributions: 2,
    topFiles: [`${username}.ts`],
    recentPRs: [],
  };
}

function stats(username: string, loc: number): GitHubStats {
  return {
    productionLOC: loc,
    activeContributors: 1,
    lastSync: '2026-12-29T00:00:00.000Z',
    contributors: [contributor(username, loc)],
  };
}

describe('mergeTeamStats', () => {
  it('sums production LOC across repos and ranks people on the combined total', () => {
    const merged = mergeTeamStats([
      {
        stats: stats('ada', 80),
        summary: {
          owner: 'acme',
          name: 'api',
          fullName: 'acme/api',
          language: 'TypeScript',
          stars: 4,
          productionLOC: 80,
          activeContributors: 1,
          branch: 'main',
          synced: true,
        },
      },
      {
        stats: {
          ...stats('grace', 20),
          contributors: [contributor('ada', 10), contributor('grace', 20)],
          productionLOC: 30,
          activeContributors: 2,
        },
        summary: {
          owner: 'acme',
          name: 'web',
          fullName: 'acme/web',
          language: 'JavaScript',
          stars: 2,
          productionLOC: 30,
          activeContributors: 2,
          branch: 'main',
          synced: true,
        },
      },
    ]);

    assert.equal(merged.productionLOC, 110);
    assert.equal(merged.contributors[0]?.username, 'ada');
    assert.equal(merged.contributors[0]?.productionLOC, 90);
    assert.equal(merged.contributors[0]?.percentShare, 81.8);
    assert.equal(merged.teamRepos?.length, 2);
  });
});
