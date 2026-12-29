'use client';

import { OverviewPage } from './overview-page';
import {
  useGitHubStats,
  useSyncGitHubStats,
} from '@/lib/hooks/use-github-stats';
import { useTeamStats } from '@/lib/hooks/use-team-stats';
import { useAppSelector } from '@/lib/store/hooks';
import { trackedBranch } from '@/lib/github/branch';

export function OverviewPageWrapper() {
  const selectedRepository = useAppSelector(
    (state) => state.repository.selectedRepository
  );
  const overviewScope = useAppSelector(
    (state) => state.repository.overviewScope
  );
  const showingAll = overviewScope === 'all';

  const params = {
    owner: selectedRepository?.owner || '',
    repo: selectedRepository?.name || '',
    branch: selectedRepository ? trackedBranch(selectedRepository) : 'main',
  };

  const { data: stats, isLoading, isFetching, error } = useGitHubStats(
    params,
    { enabled: !!selectedRepository && !showingAll, sync: false }
  );

  const teamQuery = useTeamStats(showingAll);
  const syncMutation = useSyncGitHubStats(params);
  const activeStats = showingAll ? teamQuery.data ?? null : stats ?? null;

  return (
    <OverviewPage
      stats={showingAll || selectedRepository ? activeStats : null}
      isLoading={
        showingAll
          ? teamQuery.isLoading
          : selectedRepository
            ? isLoading
            : false
      }
      isFetching={
        showingAll
          ? teamQuery.isFetching
          : selectedRepository
            ? isFetching || syncMutation.isPending
            : false
      }
      error={
        showingAll
          ? teamQuery.error
            ? (teamQuery.error as Error).message
            : null
          : error
            ? (error as Error).message
            : null
      }
      repoOwner={
        showingAll
          ? 'All'
          : selectedRepository?.owner || 'No repository'
      }
      repoName={showingAll ? 'repositories' : selectedRepository?.name || 'selected'}
      identity={
        showingAll
          ? undefined
          : stats?.repository ||
            (selectedRepository
              ? {
                  owner: selectedRepository.owner,
                  name: selectedRepository.name,
                  fullName: selectedRepository.full_name,
                  description: selectedRepository.description ?? null,
                  language: selectedRepository.language ?? null,
                  stars: selectedRepository.stars ?? 0,
                  forks: selectedRepository.forks ?? 0,
                  private: Boolean(selectedRepository.private),
                  defaultBranch: selectedRepository.default_branch,
                  ownerAvatar: `https://github.com/${selectedRepository.owner}.png`,
                }
              : undefined)
      }
      teamRepos={showingAll ? teamQuery.data?.teamRepos : undefined}
      onSync={
        showingAll
          ? () => teamQuery.refetch()
          : selectedRepository
            ? () => syncMutation.mutateAsync()
            : undefined
      }
    />
  );
}
