import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { GitHubContributor, GitHubStatsSnapshot } from '../types/github.ts';
import {
  hasTrendHistory,
  podiumOrder,
  productionLeaders,
  remainingAfterPodium,
  shareBarWidth,
  snapshotChartRows,
  topThreeByProductionLOC,
} from './ui.ts';

function contributor(
  id: string,
  productionLOC: number,
  percentShare: number,
): GitHubContributor {
  return {
    id,
    username: id,
    avatarUrl: `https://github.com/${id}.png`,
    productionLOC,
    percentShare,
    commits: 1,
    additions: productionLOC,
    deletions: 0,
    filesTouchedCount: 1,
    prsMerged: 0,
    prsClosed: 0,
    prMergeRate: 0,
    avgPrSize: 0,
    avgTimeToMergeHours: 0,
    lastActivityAt: null,
    firstActivityAt: null,
    recentCommits: 0,
    recentMergedPrs: 0,
    contributions: 0,
    topFiles: [],
    recentPRs: [],
  };
}

describe('shareBarWidth', () => {
  it('clamps ownership share into a 0-100 bar width', () => {
    assert.equal(shareBarWidth(42.26), 42.3);
    assert.equal(shareBarWidth(-4), 0);
    assert.equal(shareBarWidth(140), 100);
    assert.equal(shareBarWidth(Number.NaN), 0);
  });
});

describe('podium helpers', () => {
  const contributors = [
    contributor('c', 10, 10),
    contributor('a', 50, 50),
    contributor('b', 30, 30),
    contributor('d', 10, 10),
  ];

  it('ranks the top three by production LOC', () => {
    assert.deepEqual(
      topThreeByProductionLOC(contributors).map((entry) => entry.id),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(
      productionLeaders(contributors).map((entry) => entry.id),
      ['a', 'b', 'c', 'd'],
    );
  });

  it('places second, first, then third on the podium', () => {
    const order = podiumOrder(topThreeByProductionLOC(contributors));
    assert.deepEqual(
      order.map((entry) => [entry.rank, entry.contributor.id]),
      [
        [2, 'b'],
        [1, 'a'],
        [3, 'c'],
      ],
    );
  });

  it('omits podium members from the remaining table', () => {
    const podium = topThreeByProductionLOC(contributors);
    assert.deepEqual(
      remainingAfterPodium(contributors, podium).map((entry) => entry.id),
      ['d'],
    );
  });
});

describe('snapshot charts', () => {
  const snapshots: GitHubStatsSnapshot[] = [
    {
      createdAt: '2026-12-29T10:00:00.000Z',
      productionLOC: 200,
      activeContributors: 4,
      mergedPrsCount: 3,
    },
    {
      createdAt: '2026-12-28T10:00:00.000Z',
      productionLOC: 150,
      activeContributors: 3,
      mergedPrsCount: 1,
    },
  ];

  it('sorts snapshots oldest-first for the charts', () => {
    const rows = snapshotChartRows(snapshots);
    assert.equal(rows[0]?.productionLOC, 150);
    assert.equal(rows[1]?.productionLOC, 200);
    assert.equal(rows[1]?.mergedPrsCount, 3);
  });

  it('requires two snapshots before drawing a trend', () => {
    assert.equal(hasTrendHistory(snapshots), true);
    assert.equal(hasTrendHistory(snapshots.slice(0, 1)), false);
    assert.equal(hasTrendHistory(undefined), false);
  });
});
