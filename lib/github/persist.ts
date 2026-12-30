import type { SupabaseClient } from '@supabase/supabase-js';
import type { GitHubStats } from '@/lib/types/github';
import type { CachedFileOwnership } from '@/lib/github/tree-ownership';
import { createAdminClient } from '@/lib/supabase/admin';

export async function loadOwnershipCache(
  supabase: SupabaseClient,
  githubRepoId: number | undefined,
  owner: string,
  repo: string,
  branch: string,
): Promise<CachedFileOwnership[]> {
  if (!githubRepoId) return [];
  const { data } = await supabase
    .from('file_ownership_cache')
    .select('path, blob_sha, lines_by_login, ranges')
    .eq('github_repo_id', githubRepoId)
    .eq('branch', branch);

  if (data) {
    return data.map((row) => ({
      path: row.path,
      blobSha: row.blob_sha,
      linesByLogin: (row.lines_by_login ?? {}) as Record<string, number>,
      ranges: (row.ranges ?? []) as CachedFileOwnership['ranges'],
    }));
  }

  try {
    const admin = createAdminClient();
    const adminResult = await admin
      .from('file_ownership_cache')
      .select('path, blob_sha, lines_by_login, ranges')
      .eq('github_repo_id', githubRepoId)
      .eq('owner', owner)
      .eq('repo', repo)
      .eq('branch', branch);
    return (adminResult.data ?? []).map((row) => ({
      path: row.path,
      blobSha: row.blob_sha,
      linesByLogin: (row.lines_by_login ?? {}) as Record<string, number>,
      ranges: (row.ranges ?? []) as CachedFileOwnership['ranges'],
    }));
  } catch {
    return [];
  }
}

export async function saveOwnershipCache(
  stats: GitHubStats,
  owner: string,
  repo: string,
  branch: string,
): Promise<void> {
  if (!stats.githubRepoId || !stats.fileOwnership?.length) return;
  try {
    const admin = createAdminClient();
    const rows = stats.fileOwnership
      .filter((file) => file.blobSha)
      .map((file) => ({
        github_repo_id: stats.githubRepoId,
        owner,
        repo,
        branch,
        path: file.path,
        blob_sha: file.blobSha,
        lines_by_login: file.linesByLogin,
        ranges: [],
        updated_at: new Date().toISOString(),
      }));
    if (rows.length === 0) return;
    await admin.from('file_ownership_cache').upsert(rows, {
      onConflict: 'github_repo_id,branch,path',
    });
  } catch (error) {
    console.error('Failed to save ownership cache:', error);
  }
}

export async function saveSharedSnapshot(
  stats: GitHubStats,
  owner: string,
  repo: string,
  branch: string,
): Promise<void> {
  if (!stats.githubRepoId || !stats.commitSha) return;
  try {
    const admin = createAdminClient();
    await admin.from('shared_repo_snapshots').upsert(
      {
        github_repo_id: stats.githubRepoId,
        owner,
        repo,
        branch,
        commit_sha: stats.commitSha,
        private: Boolean(stats.repository?.private),
        stats,
        file_ownership: stats.fileOwnership ?? [],
        last_synced_at: stats.lastSync,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'github_repo_id,branch' },
    );
  } catch (error) {
    console.error('Failed to save shared snapshot:', error);
  }
}

export async function loadSharedSnapshot(
  githubRepoId: number,
  branch: string,
): Promise<GitHubStats | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('shared_repo_snapshots')
      .select('stats, private')
      .eq('github_repo_id', githubRepoId)
      .eq('branch', branch)
      .maybeSingle();
    return (data?.stats as GitHubStats | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function loadPublicSharedSnapshot(
  owner: string,
  repo: string,
  branch: string,
): Promise<{ stats: GitHubStats; private: boolean } | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('shared_repo_snapshots')
      .select('stats, private')
      .eq('owner', owner)
      .eq('repo', repo)
      .eq('branch', branch)
      .maybeSingle();
    if (!data?.stats) return null;
    return {
      stats: data.stats as GitHubStats,
      private: Boolean(data.private),
    };
  } catch {
    return null;
  }
}

export async function saveContributorSnapshots(
  supabase: SupabaseClient,
  userId: string,
  owner: string,
  repo: string,
  branch: string,
  stats: GitHubStats,
): Promise<void> {
  if (stats.contributors.length === 0) return;
  const createdAt = stats.lastSync;
  await supabase.from('contributor_snapshots').insert(
    stats.contributors.map((contributor) => ({
      user_id: userId,
      owner,
      repo,
      branch,
      login: contributor.username,
      production_loc: contributor.productionLOC,
      percent_share: contributor.percentShare,
      created_at: createdAt,
    })),
  );
}

export async function loadContributorHistory(
  supabase: SupabaseClient,
  userId: string,
  owner: string,
  repo: string,
  branch: string,
): Promise<GitHubStats['contributorHistory']> {
  const { data } = await supabase
    .from('contributor_snapshots')
    .select('created_at, login, production_loc, percent_share')
    .eq('user_id', userId)
    .eq('owner', owner)
    .eq('repo', repo)
    .eq('branch', branch)
    .order('created_at', { ascending: false })
    .limit(360);

  return (data ?? [])
    .slice()
    .reverse()
    .map((row) => ({
      createdAt: row.created_at,
      login: row.login,
      productionLOC: row.production_loc,
      percentShare: Number(row.percent_share),
    }));
}

export function applyContributorDeltas(stats: GitHubStats): GitHubStats {
  const history = stats.contributorHistory ?? [];
  if (history.length === 0) return stats;
  const times = [...new Set(history.map((point) => point.createdAt))].sort();
  if (times.length < 2) return stats;
  const previousAt = times[times.length - 2];
  const previous = new Map(
    history
      .filter((point) => point.createdAt === previousAt)
      .map((point) => [point.login, point.productionLOC]),
  );
  return {
    ...stats,
    contributors: stats.contributors.map((contributor) => ({
      ...contributor,
      locDelta:
        previous.has(contributor.username)
          ? contributor.productionLOC - (previous.get(contributor.username) ?? 0)
          : null,
    })),
  };
}

export async function loadPublicSnapshotHistory(
  owner: string,
  repo: string,
  branch: string,
): Promise<GitHubStats['snapshots']> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('public_stats_snapshots')
      .select('created_at, production_loc, active_contributors, merged_prs_count')
      .eq('owner', owner)
      .eq('repo', repo)
      .eq('branch', branch)
      .order('created_at', { ascending: false })
      .limit(30);
    if (!data?.length) return undefined;
    return data
      .slice()
      .reverse()
      .map((snapshot) => ({
        createdAt: snapshot.created_at,
        productionLOC: snapshot.production_loc,
        activeContributors: snapshot.active_contributors,
        mergedPrsCount: snapshot.merged_prs_count,
      }));
  } catch {
    return undefined;
  }
}

export async function recordPublicSnapshotRow(
  owner: string,
  repo: string,
  branch: string,
  stats: GitHubStats,
): Promise<GitHubStats['snapshots']> {
  try {
    const admin = createAdminClient();
    await admin.from('public_stats_snapshots').insert({
      owner,
      repo,
      branch,
      production_loc: stats.productionLOC,
      active_contributors: stats.activeContributors,
      merged_prs_count: stats.contributors.reduce(
        (sum, contributor) => sum + contributor.recentMergedPrs,
        0,
      ),
    });
    const { data } = await admin
      .from('public_stats_snapshots')
      .select('created_at, production_loc, active_contributors, merged_prs_count')
      .eq('owner', owner)
      .eq('repo', repo)
      .eq('branch', branch)
      .order('created_at', { ascending: false })
      .limit(30);
    return (data ?? [])
      .slice()
      .reverse()
      .map((snapshot) => ({
        createdAt: snapshot.created_at,
        productionLOC: snapshot.production_loc,
        activeContributors: snapshot.active_contributors,
        mergedPrsCount: snapshot.merged_prs_count,
      }));
  } catch {
    return undefined;
  }
}
