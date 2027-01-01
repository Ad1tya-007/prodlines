'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GitBranch, Clock, Share2, Users, Check } from 'lucide-react';
import type { GitHubStats } from '@/lib/types/github';
import { ContributorsTab } from './contributors-tab';
import { trackedBranch } from '@/lib/github/branch';
import { RepoIdentity } from '@/components/repos/repo-identity';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { KnowledgeRiskCards } from '@/components/ownership/knowledge-risk-cards';
import { DirectoryMap } from '@/components/ownership/directory-map';
import { CodeownersDriftPanel } from '@/components/ownership/codeowners-drift';
import { PrImpactPanel } from '@/components/ownership/pr-impact-panel';
import { ContributorHistoryChart } from '@/components/ownership/contributor-history-chart';

export interface RepoInfo {
  id: string;
  full_name: string;
  owner: string;
  name: string;
  default_branch: string;
  production_branch?: string | null;
  last_synced_at?: string;
  description?: string | null;
  private?: boolean;
  language?: string | null;
  stars?: number;
  forks?: number;
}

interface LeaderboardPageProps {
  stats: GitHubStats | null;
  repoInfo: RepoInfo | null;
  repoFullName: string;
}

function formatLastSync(lastSync: string | undefined) {
  if (!lastSync) return 'Never';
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

export function LeaderboardPage({
  stats,
  repoInfo,
  repoFullName,
}: LeaderboardPageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const [owner, repo] = repoFullName.split('/');
  const contributors = stats?.contributors || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-medium tracking-tight">
              {owner}/{repo}
            </h1>
            {repoInfo && (
              <Badge variant="outline" className="flex items-center gap-1">
                <GitBranch className="h-3 w-3" />
                {trackedBranch(repoInfo)}
              </Badge>
            )}
          </div>
          {stats && (
            <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                Last sync: {formatLastSync(stats.lastSync)}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                {stats.activeContributors} contributors
              </span>
              {stats.ownershipSource && (
                <span>
                  {stats.ownershipSource === 'current-tree'
                    ? 'Current-tree ownership'
                    : 'Commit-window estimate'}
                </span>
              )}
            </div>
          )}
          {stats?.syncCoverage && (
            <p className="text-xs text-muted-foreground mt-1">
              Synced {stats.syncCoverage.commitsFetched} commits,{' '}
              {stats.syncCoverage.pullRequestsFetched} closed PRs, blamed{' '}
              {stats.syncCoverage.treeFilesBlamed} new /{' '}
              {stats.syncCoverage.treeFilesReused ?? 0} reused of{' '}
              {stats.syncCoverage.treeFilesConsidered} source files
              {stats.syncCoverage.commitsTruncated ||
              stats.syncCoverage.pullRequestsTruncated ||
              stats.syncCoverage.treeFilesTruncated
                ? ' (history truncated)'
                : ''}
            </p>
          )}
          {repoInfo && (
            <div className="mt-3">
              <RepoIdentity
                identity={{
                  owner: repoInfo.owner,
                  name: repoInfo.name,
                  fullName: repoInfo.full_name,
                  description:
                    stats?.repository?.description ?? repoInfo.description ?? null,
                  language: stats?.repository?.language ?? repoInfo.language ?? null,
                  stars: stats?.repository?.stars ?? repoInfo.stars ?? 0,
                  forks: stats?.repository?.forks ?? repoInfo.forks ?? 0,
                  private: stats?.repository?.private ?? repoInfo.private ?? false,
                  ownerAvatar:
                    stats?.repository?.ownerAvatar ||
                    `https://github.com/${repoInfo.owner}.png`,
                  defaultBranch: repoInfo.default_branch,
                }}
                branch={trackedBranch(repoInfo)}
              />
            </div>
          )}
        </div>
        <Button
          variant="outline"
          className="bg-transparent"
          onClick={handleCopyLink}>
          {copied ? (
            <>
              <Check className="h-4 w-4 mr-2 text-green-500" />
              Copied!
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4 mr-2" />
              Share
            </>
          )}
        </Button>
      </div>

      {stats && (
        <div className="space-y-4">
          <KnowledgeRiskCards stats={stats} />
          <ContributorHistoryChart stats={stats} />
          <Tabs defaultValue="contributors">
            <TabsList>
              <TabsTrigger value="contributors">Contributors</TabsTrigger>
              <TabsTrigger value="directories">Directories</TabsTrigger>
              <TabsTrigger value="codeowners">CODEOWNERS</TabsTrigger>
              <TabsTrigger value="prs">PR impact</TabsTrigger>
            </TabsList>
            <TabsContent value="contributors">
              <ContributorsTab contributors={contributors} />
            </TabsContent>
            <TabsContent value="directories">
              <DirectoryMap stats={stats} />
            </TabsContent>
            <TabsContent value="codeowners">
              <CodeownersDriftPanel stats={stats} />
            </TabsContent>
            <TabsContent value="prs">
              <PrImpactPanel
                owner={owner}
                repo={repo}
                branch={repoInfo ? trackedBranch(repoInfo) : stats.branch || 'main'}
              />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
