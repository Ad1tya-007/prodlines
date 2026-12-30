export interface PullRequest {
  title: string;
  url: string;
  number: number;
  linesAdded: number;
  linesDeleted: number;
  mergedAt: string;
}

export interface GitHubContributor {
  id: string;
  username: string;
  displayName?: string | null;
  avatarUrl: string;
  productionLOC: number;
  percentShare: number;
  commits: number;
  additions: number;
  deletions: number;
  filesTouchedCount: number;
  prsMerged: number;
  prsClosed: number;
  prMergeRate: number;
  avgPrSize: number;
  avgTimeToMergeHours: number;
  lastActivityAt: string | null;
  firstActivityAt: string | null;
  recentCommits: number;
  recentMergedPrs: number;
  contributions: number;
  topFiles: string[];
  recentPRs: PullRequest[];
  survivingRatio?: number | null;
  locDelta?: number | null;
  unresolved?: boolean;
}

export interface GitHubStatsTrend {
  value: string;
  up: boolean;
}

export interface GitHubStatsSnapshot {
  createdAt: string;
  productionLOC: number;
  activeContributors: number;
  mergedPrsCount: number;
}

export interface ContributorSnapshotPoint {
  createdAt: string;
  login: string;
  productionLOC: number;
  percentShare: number;
}

export interface SyncCoverage {
  commitsFetched: number;
  commitsTruncated: boolean;
  commitDetailsFetched: number;
  commitDetailsTruncated: boolean;
  pullRequestsFetched: number;
  pullRequestsTruncated: boolean;
  pullRequestDetailsFetched: number;
  pullRequestDetailsTruncated: boolean;
  treeFilesConsidered: number;
  treeFilesBlamed: number;
  treeFilesReused: number;
  treeFilesTruncated: boolean;
  treeTruncated: boolean;
}

export interface RepoIdentity {
  owner: string;
  name: string;
  fullName: string;
  ownerAvatar: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  private: boolean;
  defaultBranch: string;
}

export interface TeamRepoSummary {
  owner: string;
  name: string;
  fullName: string;
  language: string | null;
  stars: number;
  productionLOC: number;
  activeContributors: number;
  branch: string;
  synced: boolean;
}

export interface GitHubStats {
  productionLOC: number;
  activeContributors: number;
  lastSync: string;
  contributors: GitHubContributor[];
  repository?: RepoIdentity;
  teamRepos?: TeamRepoSummary[];
  /** Trend vs previous sync (null when no previous snapshot) */
  productionLOCTrend?: GitHubStatsTrend | null;
  /** Trend vs previous sync (null when no previous snapshot) */
  activeContributorsTrend?: GitHubStatsTrend | null;
  /** Snapshot history for trend charts (oldest first when returned by the API) */
  snapshots?: GitHubStatsSnapshot[];
  ownershipSource?: 'current-tree' | 'commit-window';
  branch?: string;
  commitSha?: string;
  githubRepoId?: number;
  syncCoverage?: SyncCoverage;
  contributorHistory?: ContributorSnapshotPoint[];
  fileOwnership?: Array<{
    path: string;
    blobSha?: string;
    linesByLogin: Record<string, number>;
  }>;
  ownershipTree?: unknown;
  knowledgeRisk?: {
    busFactor: number;
    herfindahl: number;
    soleOwnerDirectories: string[];
  };
  codeownersDrift?: {
    present: boolean;
    rules: number;
    filesChecked: number;
    mismatches: Array<{
      path: string;
      declared: string[];
      actual: string[];
      topOwner: string | null;
      unmatched: boolean;
    }>;
    unowned: string[];
  };
  unresolvedAuthors?: string[];
  syncJob?: {
    id: string;
    status: string;
    progress: string | null;
  } | null;
}

import type { LucideIcon } from 'lucide-react';

export interface KPICard {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  trend: string | null;
  trendUp: boolean | null;
}

export interface GitHubRepository {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  ownerAvatar: string;
  description: string | null;
  private: boolean;
  defaultBranch: string;
  stars: number;
  forks: number;
  language: string | null;
  updatedAt: string;
  pushedAt: string;
}
