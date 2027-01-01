'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Code2,
  Users,
  Clock,
  GitBranch,
  Search,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KPICard as KPICardType } from '@/lib/types/github';
import { KPICard, KPICardSkeleton } from '../overview/kpi-card';
import { OverviewLeaderboard } from '../overview/overview-leaderboard';
import { OverviewLoadingState } from '../overview/overview-states';
import { SnapshotTrendCharts } from '../overview/snapshot-trend-charts';
import { RepoIdentity } from '@/components/repos/repo-identity';
import { ContributorsTab } from '../leaderboard/contributors-tab';
import { KnowledgeRiskCards } from '@/components/ownership/knowledge-risk-cards';
import { DirectoryMap } from '@/components/ownership/directory-map';
import { CodeownersDriftPanel } from '@/components/ownership/codeowners-drift';
import { usePublicGitHubStats } from '@/lib/hooks/use-public-github-stats';
import { toast } from 'sonner';
import Navbar from '@/components/navbar';

function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  try {
    // Remove trailing slashes and .git
    const cleanUrl = url
      .trim()
      .replace(/\.git$/, '')
      .replace(/\/$/, '');

    // Match github.com URLs
    const githubRegex = /github\.com\/([^\/]+)\/([^\/]+)/;
    const match = cleanUrl.match(githubRegex);

    if (match) {
      return {
        owner: match[1],
        repo: match[2],
      };
    }

    // Try owner/repo format
    const shortFormatRegex = /^([^\/]+)\/([^\/]+)$/;
    const shortMatch = cleanUrl.match(shortFormatRegex);

    if (shortMatch) {
      return {
        owner: shortMatch[1],
        repo: shortMatch[2],
      };
    }

    return null;
  } catch {
    return null;
  }
}

function formatLastSync(lastSync: string) {
  try {
    const date = new Date(lastSync);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60)
      return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24)
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  } catch {
    return lastSync;
  }
}

export function PublicStatsPage() {
  const [repoUrl, setRepoUrl] = useState('');
  const [repoParams, setRepoParams] = useState<{
    owner: string;
    repo: string;
    branch?: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'leaderboard'>(
    'overview',
  );
  const [copied, setCopied] = useState(false);

  const {
    data: stats,
    isLoading,
    error,
    refetch,
    isFetching,
  } = usePublicGitHubStats(repoParams || { owner: '', repo: '' }, {
    enabled: !!repoParams,
  });

  const { data: branchInfo } = useQuery({
    queryKey: ['public-branches', repoParams?.owner, repoParams?.repo],
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        owner: repoParams?.owner || '',
        repo: repoParams?.repo || '',
      });
      const response = await fetch(`/api/github/public-branches?${searchParams}`);
      if (!response.ok) {
        throw new Error('Failed to fetch branches');
      }
      return response.json() as Promise<{
        branches: string[];
        defaultBranch: string;
      }>;
    },
    enabled: !!repoParams,
  });

  useEffect(() => {
    if (stats?.branch && repoParams && repoParams.branch !== stats.branch) {
      setRepoParams({ ...repoParams, branch: stats.branch });
    }
  }, [stats?.branch, repoParams]);

  const handleSearch = () => {
    const parsed = parseGitHubUrl(repoUrl);

    if (!parsed) {
      toast.error(
        'Invalid GitHub URL. Please enter a valid repository URL or owner/repo format.',
      );
      return;
    }

    setRepoParams({
      owner: parsed.owner,
      repo: parsed.repo,
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const handleResync = async () => {
    try {
      await refetch();
      toast.success('Stats refreshed successfully!');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to refresh stats';
      toast.error(message);
    }
  };

  const kpiCards: KPICardType[] = stats
    ? [
        {
          title: 'Production LOC',
          value: stats.productionLOC.toLocaleString(),
          description: 'Lines in production',
          icon: Code2,
          trend: null,
          trendUp: null,
        },
        {
          title: 'Active Contributors',
          value: stats.activeContributors.toString(),
          description: 'This month',
          icon: Users,
          trend: null,
          trendUp: null,
        },
        {
          title: 'Merged PRs',
          value: stats.contributors
            .reduce((sum, contributor) => sum + contributor.recentMergedPrs, 0)
            .toString(),
          description: 'Last 30 days',
          icon: GitBranch,
          trend: null,
          trendUp: null,
        },
        {
          title: 'Last Sync',
          value: formatLastSync(stats.lastSync),
          description: '',
          icon: Clock,
          trend: null,
          trendUp: null,
        },
      ]
    : [];

  const displayStats = stats && !error && stats.contributors.length > 0;
  const errorMessage = error instanceof Error ? error.message : null;
  const isPrivateRepoError =
    errorMessage?.includes('private') || errorMessage?.includes('Private');

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        <div className="space-y-4 sm:space-y-6">
          <div className="space-y-1 sm:space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal leading-tight">
              Public Repository Stats
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              View production code ownership for any public GitHub repository
            </p>
          </div>

          {/* Search Input */}
          <div className="mx-auto w-full min-w-0 max-w-2xl">
            <div className="search-composer flex flex-col sm:flex-row gap-2 w-full">
              <Input
                type="text"
                placeholder="GitHub URL or owner/repo"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                onKeyPress={handleKeyPress}
                className="flex-1 min-w-0 w-full sm:w-auto border-0 bg-transparent shadow-none focus-visible:ring-0 h-11"
              />
              <Button
                onClick={handleSearch}
                disabled={!repoUrl.trim() || isLoading}
                className="w-full sm:w-auto shrink-0 px-5 min-h-10 sm:min-h-9 rounded-full">
                <Search className="h-4 w-4 mr-2 shrink-0" />
                Search
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              e.g. vercel/next.js or github.com/vercel/next.js
            </p>
          </div>

          {/* Error State */}
          {errorMessage && (
            <div
              className={cn(
                'w-full max-w-2xl mx-auto p-3 sm:p-4 rounded-lg border min-w-0',
                isPrivateRepoError
                  ? 'bg-yellow-500/10 border-yellow-500/50 text-yellow-600 dark:text-yellow-400'
                  : 'bg-destructive/10 border-destructive/50 text-destructive',
              )}>
              <div className="flex items-start gap-3 min-w-0">
                <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm sm:text-base">
                    {isPrivateRepoError ? 'Private Repository' : 'Error'}
                  </p>
                  <p className="text-xs sm:text-sm mt-1 wrap-break-word">
                    {errorMessage}
                  </p>
                  {isPrivateRepoError && (
                    <p className="text-xs sm:text-sm mt-2 wrap-break-word">
                      To view stats for private repositories, please sign in and
                      connect your GitHub account.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Loading State */}
          {isLoading && <OverviewLoadingState />}

          {/* Stats Display */}
          {displayStats && repoParams && (
            <>
              {/* Repository Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
                    <h1 className="text-xl sm:text-2xl font-medium truncate min-w-0">
                      {repoParams.owner}/{repoParams.repo}
                    </h1>
                    <Select
                      value={repoParams.branch || stats?.branch || branchInfo?.defaultBranch || ''}
                      onValueChange={(branch) =>
                        setRepoParams({ ...repoParams, branch })
                      }>
                      <SelectTrigger className="h-8 w-56">
                        <GitBranch className="h-3 w-3 mr-1" />
                        <SelectValue placeholder="Branch" />
                      </SelectTrigger>
                      <SelectContent>
                        {(branchInfo?.branches?.length
                          ? branchInfo.branches
                          : [repoParams.branch || stats?.branch || 'main']
                        ).map((branch) => (
                          <SelectItem key={branch} value={branch}>
                            {branch}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {stats && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs sm:text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                        Last sync: {formatLastSync(stats.lastSync)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                        {stats.activeContributors} contributors
                      </span>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats?.ownershipSource === 'current-tree'
                      ? 'Counts lines that still exist on the selected branch'
                      : 'Stats are cached for faster retrieval'}
                  </p>
                  {stats?.syncCoverage && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Synced {stats.syncCoverage.commitsFetched} commits,{' '}
                      {stats.syncCoverage.pullRequestsFetched} closed PRs, blamed{' '}
                      {stats.syncCoverage.treeFilesBlamed} of{' '}
                      {stats.syncCoverage.treeFilesConsidered} source files
                    </p>
                  )}
                  {stats?.repository && (
                    <div className="mt-3">
                      <RepoIdentity
                        identity={stats.repository}
                        branch={stats.branch || repoParams.branch}
                      />
                    </div>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-transparent w-full sm:w-auto shrink-0 min-h-10 sm:min-h-9"
                  onClick={handleResync}
                  disabled={isLoading || isFetching}>
                  <RefreshCw
                    className={cn('h-4 w-4 mr-2 shrink-0', isFetching && 'animate-spin')}
                  />
                  {isFetching ? 'Refreshing...' : 'Refresh'}
                </Button>
              </div>

              {/* Tabs */}
              <div className="flex gap-0 border-b border-border/50 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
                <button
                  onClick={() => setActiveTab('overview')}
                  className={cn(
                    'px-4 py-3 sm:py-2 text-sm font-medium transition-colors relative shrink-0 min-h-[44px] sm:min-h-0 touch-manipulation',
                    activeTab === 'overview'
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}>
                  Overview
                  {activeTab === 'overview' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('leaderboard')}
                  className={cn(
                    'px-4 py-3 sm:py-2 text-sm font-medium transition-colors relative shrink-0 min-h-[44px] sm:min-h-0 touch-manipulation',
                    activeTab === 'leaderboard'
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}>
                  Leaderboard
                  {activeTab === 'leaderboard' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground" />
                  )}
                </button>
              </div>

              {/* Tab Content */}
              {activeTab === 'overview' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {isLoading
                      ? [...Array(4)].map((_, i) => <KPICardSkeleton key={i} />)
                      : kpiCards.map((card, index) => (
                          <KPICard key={card.title} card={card} index={index} />
                        ))}
                  </div>

                  <KnowledgeRiskCards stats={stats} />

                  <SnapshotTrendCharts snapshots={stats.snapshots} />

                  <DirectoryMap stats={stats} />

                  <CodeownersDriftPanel stats={stats} />

                  <div className="min-w-0 overflow-hidden">
                    <OverviewLeaderboard
                      contributors={stats.contributors}
                      isLoading={isLoading}
                      leaderboardHref="/leaderboard"
                    />
                  </div>
                </>
              ) : (
                <div className="min-w-0 overflow-x-auto">
                  <ContributorsTab contributors={stats.contributors} />
                </div>
              )}
            </>
          )}

          {/* Empty State */}
          {!repoParams && !isLoading && (
            <div className="text-center py-8 sm:py-12 space-y-4 px-2">
              <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-muted">
                <Code2 className="h-7 w-7 sm:h-8 sm:w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-semibold">
                  No repository selected
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                  Enter a public GitHub repository URL above to view its stats
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
