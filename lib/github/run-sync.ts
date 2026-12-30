import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchGitHubStats } from '@/lib/github/stats';
import {
  loadOwnershipCache,
  saveContributorSnapshots,
  saveOwnershipCache,
  saveSharedSnapshot,
} from '@/lib/github/persist';
import { notifyStatsSynced } from '@/lib/github/notify-sync';
import { verifyGitHubRepoAccess } from '@/lib/github/access';
import { getLastRateLimit, hasRateLimitBudget } from '@/lib/github/client';
import type { GitHubStats } from '@/lib/types/github';

export async function runRepoSync(options: {
  supabase: SupabaseClient;
  user: { id: string; email?: string | null };
  owner: string;
  repo: string;
  branch: string;
  githubToken: string;
  notify?: boolean;
}): Promise<GitHubStats> {
  const access = await verifyGitHubRepoAccess(
    options.owner,
    options.repo,
    options.githubToken,
  );
  if (!access.ok) {
    throw new Error(
      access.status === 404
        ? 'Repository not found or is private.'
        : `GitHub access check failed: ${access.status}`,
    );
  }

  if (!hasRateLimitBudget(15)) {
    throw new Error('GitHub rate limit budget is too low to sync right now.');
  }

  const cache = await loadOwnershipCache(
    options.supabase,
    access.id ?? undefined,
    options.owner,
    options.repo,
    options.branch,
  );

  const stats = await fetchGitHubStats(
    options.owner,
    options.repo,
    options.branch,
    options.githubToken,
    { cache },
  );

  const mergedPrsCount = stats.contributors.reduce(
    (sum, contributor) => sum + contributor.recentMergedPrs,
    0,
  );

  await options.supabase.from('github_stats_snapshots').insert({
    user_id: options.user.id,
    owner: options.owner,
    repo: options.repo,
    branch: options.branch,
    production_loc: stats.productionLOC,
    active_contributors: stats.activeContributors,
    merged_prs_count: mergedPrsCount,
  });

  await saveContributorSnapshots(
    options.supabase,
    options.user.id,
    options.owner,
    options.repo,
    options.branch,
    stats,
  );

  const { error: upsertError } = await options.supabase.from('github_stats').upsert(
    {
      user_id: options.user.id,
      owner: options.owner,
      repo: options.repo,
      branch: options.branch,
      stats,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: 'user_id,owner,repo,branch',
      ignoreDuplicates: false,
    },
  );

  if (upsertError) {
    console.error('Error saving github_stats:', upsertError);
  } else {
    await options.supabase
      .from('repositories')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('user_id', options.user.id)
      .eq('owner', options.owner)
      .eq('name', options.repo);

    if (options.notify !== false) {
      await notifyStatsSynced(
        options.supabase,
        options.user,
        options.owner,
        options.repo,
        options.branch,
      );
    }
  }

  await saveOwnershipCache(stats, options.owner, options.repo, options.branch);
  await saveSharedSnapshot(stats, options.owner, options.repo, options.branch);

  return {
    ...stats,
    syncJob: {
      id: 'inline',
      status: 'succeeded',
      progress: `rate limit remaining ${getLastRateLimit().remaining ?? 'unknown'}`,
    },
  };
}
