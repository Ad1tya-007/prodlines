import type { GitHubStats, RepoIdentity, SyncCoverage } from '@/lib/types/github';
import {
  fetchPaginated,
  githubJson,
  mapPool,
} from '@/lib/github/client';
import {
  COMMIT_DETAIL_LIMIT,
  COMMIT_MAX_PAGES,
  COMMIT_PAGE_SIZE,
  PR_DETAIL_LIMIT,
  PR_MAX_PAGES,
  PR_PAGE_SIZE,
  isBotAuthor,
  rankTouchedFiles,
} from '@/lib/github/history';
import {
  aggregateTreeOwnership,
  blameFiles,
  fetchRepoTextFile,
  fetchRepoTree,
  planIncrementalBlame,
  selectBlameFiles,
  topFilePaths,
  type CachedFileOwnership,
  type FileOwnership,
} from '@/lib/github/tree-ownership';
import {
  mergeLinesByIdentity,
  parseMailmap,
  resolveIdentity,
  type ResolvedIdentity,
} from '@/lib/github/identity';
import { survivingRatio } from '@/lib/github/half-life';
import {
  codeownersDrift,
  parseCodeowners,
} from '@/lib/github/codeowners';
import {
  buildOwnershipTree,
  flattenDirectories,
} from '@/lib/github/ownership-tree';
import { knowledgeRisk } from '@/lib/github/risk';

export interface FetchGitHubStatsOptions {
  cache?: CachedFileOwnership[];
}

interface ContributorAccumulator {
  commits: number;
  additions: number;
  deletions: number;
  files: Map<string, number>;
  prs: Array<{
    title: string;
    url: string;
    number: number;
    linesAdded: number;
    linesDeleted: number;
    mergedAt: string;
  }>;
  firstCommitAt: string | null;
  lastCommitAt: string | null;
  recentCommits: number;
  prsClosed: number;
  prsMerged: number;
  prMergeTimeTotalMs: number;
  prMergeTimeCount: number;
  prSizeTotal: number;
  prSizeCount: number;
  firstPrMergedAt: string | null;
  lastPrMergedAt: string | null;
  recentMergedPrs: number;
}

function emptyStats(): ContributorAccumulator {
  return {
    commits: 0,
    additions: 0,
    deletions: 0,
    files: new Map(),
    prs: [],
    firstCommitAt: null,
    lastCommitAt: null,
    recentCommits: 0,
    prsClosed: 0,
    prsMerged: 0,
    prMergeTimeTotalMs: 0,
    prMergeTimeCount: 0,
    prSizeTotal: 0,
    prSizeCount: 0,
    firstPrMergedAt: null,
    lastPrMergedAt: null,
    recentMergedPrs: 0,
  };
}

function ensureContributor(
  map: Map<string, ContributorAccumulator>,
  author: string,
): ContributorAccumulator {
  if (!map.has(author)) {
    map.set(author, emptyStats());
  }
  return map.get(author)!;
}

function touchFile(stats: ContributorAccumulator, filename: string) {
  if (
    !filename ||
    filename.includes('node_modules') ||
    filename.includes('dist')
  ) {
    return;
  }
  stats.files.set(filename, (stats.files.get(filename) ?? 0) + 1);
}

export async function fetchGitHubStats(
  owner: string,
  repo: string,
  branch: string = 'main',
  githubToken: string,
  options: FetchGitHubStatsOptions = {},
): Promise<GitHubStats> {
  if (!githubToken) {
    throw new Error('GitHub token is required');
  }

  const baseUrl = 'https://api.github.com';

  const repoResponse = await fetch(`${baseUrl}/repos/${owner}/${repo}`, {
    headers: {
      Authorization: `Bearer ${githubToken}`,
      Accept: 'application/vnd.github.v3+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!repoResponse.ok) {
    const errorText = await repoResponse.text().catch(() => '');
    if (repoResponse.status === 401) {
      throw new Error(
        `Invalid or expired GitHub token. Please check your GITHUB_TOKEN environment variable and restart the dev server. Status: ${repoResponse.status}`,
      );
    }
    if (repoResponse.status === 404) {
      throw new Error(
        `Repository not found or is private. Please ensure the repository exists and is public. Status: 404`,
      );
    }
    if (repoResponse.status === 403) {
      throw new Error(
        `Access forbidden. This repository may be private or you don't have permission to access it. Status: 403`,
      );
    }
    console.error(
      `GitHub API Error fetching repo (${repoResponse.status}):`,
      errorText,
    );
    throw new Error(
      `Failed to fetch repo: ${repoResponse.status} ${repoResponse.statusText}`,
    );
  }

  const repoData = (await repoResponse.json()) as {
    id?: number;
    full_name?: string;
    description?: string | null;
    language?: string | null;
    stargazers_count?: number;
    forks_count?: number;
    private?: boolean;
    default_branch?: string;
    owner?: { login?: string; avatar_url?: string };
  };
  const repository: RepoIdentity = {
    owner,
    name: repo,
    fullName: repoData.full_name || `${owner}/${repo}`,
    ownerAvatar:
      repoData.owner?.avatar_url || `https://github.com/${owner}.png`,
    description: repoData.description ?? null,
    language: repoData.language ?? null,
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    private: Boolean(repoData.private),
    defaultBranch: repoData.default_branch || branch,
  };

  const branchResult = await githubJson<{ commit?: { sha?: string } }>(
    `${baseUrl}/repos/${owner}/${repo}/branches/${encodeURIComponent(branch)}`,
    githubToken,
  );
  if (!branchResult.ok || !branchResult.data?.commit?.sha) {
    throw new Error(`Failed to fetch branch: ${branch}`);
  }
  const branchSha = branchResult.data.commit.sha;

  const contributorsResponse = await fetch(
    `${baseUrl}/repos/${owner}/${repo}/contributors?per_page=100`,
    {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github.v3+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );
  const contributorsData = contributorsResponse.ok
    ? await contributorsResponse.json()
    : [];

  const commitsPage = await fetchPaginated<any>(
    `${baseUrl}/repos/${owner}/${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=${COMMIT_PAGE_SIZE}`,
    githubToken,
    COMMIT_MAX_PAGES,
  );
  const prsPage = await fetchPaginated<any>(
    `${baseUrl}/repos/${owner}/${repo}/pulls?state=closed&base=${encodeURIComponent(branch)}&per_page=${PR_PAGE_SIZE}&sort=updated&direction=desc`,
    githubToken,
    PR_MAX_PAGES,
  );

  const now = Date.now();
  const recentWindowMs = 30 * 24 * 60 * 60 * 1000;
  const contributorStats = new Map<string, ContributorAccumulator>();

  const commitsForDetails = commitsPage.items.slice(0, COMMIT_DETAIL_LIMIT);
  await mapPool(commitsForDetails, 5, async (commit) => {
    const author = commit.author?.login || commit.commit?.author?.name;
    if (isBotAuthor(author)) return;

    const stats = ensureContributor(contributorStats, author);
    stats.commits++;
    const commitDate = commit.commit?.author?.date
      ? new Date(commit.commit.author.date)
      : null;
    if (commitDate && !Number.isNaN(commitDate.getTime())) {
      const commitIso = commitDate.toISOString();
      if (!stats.firstCommitAt || commitIso < stats.firstCommitAt) {
        stats.firstCommitAt = commitIso;
      }
      if (!stats.lastCommitAt || commitIso > stats.lastCommitAt) {
        stats.lastCommitAt = commitIso;
      }
      if (now - commitDate.getTime() <= recentWindowMs) {
        stats.recentCommits++;
      }
    }

    try {
      const commitDetailResponse = await fetch(commit.url, {
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github.v3+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      });
      if (commitDetailResponse.ok) {
        const commitDetail = await commitDetailResponse.json();
        if (commitDetail.stats) {
          stats.additions += commitDetail.stats.additions || 0;
          stats.deletions += commitDetail.stats.deletions || 0;
        }
        if (commitDetail.files) {
          commitDetail.files.forEach((file: { filename?: string }) => {
            if (file.filename) touchFile(stats, file.filename);
          });
        }
      }
    } catch {
      // Skip if commit detail fetch fails
    }
  });

  // Count remaining listed commits even when details were not fetched.
  for (const commit of commitsPage.items.slice(COMMIT_DETAIL_LIMIT)) {
    const author = commit.author?.login || commit.commit?.author?.name;
    if (isBotAuthor(author)) continue;
    const stats = ensureContributor(contributorStats, author);
    stats.commits++;
    const commitDate = commit.commit?.author?.date
      ? new Date(commit.commit.author.date)
      : null;
    if (commitDate && !Number.isNaN(commitDate.getTime())) {
      const commitIso = commitDate.toISOString();
      if (!stats.firstCommitAt || commitIso < stats.firstCommitAt) {
        stats.firstCommitAt = commitIso;
      }
      if (!stats.lastCommitAt || commitIso > stats.lastCommitAt) {
        stats.lastCommitAt = commitIso;
      }
      if (now - commitDate.getTime() <= recentWindowMs) {
        stats.recentCommits++;
      }
    }
  }

  for (const pr of prsPage.items) {
    const author = pr.user?.login;
    if (isBotAuthor(author)) continue;

    const stats = ensureContributor(contributorStats, author);
    stats.prsClosed++;

    if (pr.merged_at) {
      stats.prsMerged++;
      const mergedAt = new Date(pr.merged_at);
      if (!Number.isNaN(mergedAt.getTime())) {
        const mergedIso = mergedAt.toISOString();
        if (!stats.firstPrMergedAt || mergedIso < stats.firstPrMergedAt) {
          stats.firstPrMergedAt = mergedIso;
        }
        if (!stats.lastPrMergedAt || mergedIso > stats.lastPrMergedAt) {
          stats.lastPrMergedAt = mergedIso;
        }
        if (now - mergedAt.getTime() <= recentWindowMs) {
          stats.recentMergedPrs++;
        }
      }

      if (pr.created_at) {
        const createdAt = new Date(pr.created_at);
        if (
          !Number.isNaN(createdAt.getTime()) &&
          !Number.isNaN(mergedAt.getTime())
        ) {
          stats.prMergeTimeTotalMs += mergedAt.getTime() - createdAt.getTime();
          stats.prMergeTimeCount++;
        }
      }
    }
  }

  const mergedPRs = prsPage.items.filter((pr: { merged_at?: string }) => pr.merged_at);
  const prsToProcess = mergedPRs.slice(0, PR_DETAIL_LIMIT);

  await mapPool(prsToProcess, 5, async (pr: any) => {
    const author = pr.user?.login;
    if (isBotAuthor(author)) return;
    const stats = ensureContributor(contributorStats, author);

    let linesAdded = 0;
    let linesDeleted = 0;
    try {
      const prDetailResponse = await fetch(
        `${baseUrl}/repos/${owner}/${repo}/pulls/${pr.number}`,
        {
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: 'application/vnd.github.v3+json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
        },
      );
      if (prDetailResponse.ok) {
        const prDetail = await prDetailResponse.json();
        linesAdded = prDetail.additions || 0;
        linesDeleted = prDetail.deletions || 0;
      }
    } catch (e) {
      console.error(`Failed to fetch PR #${pr.number} details:`, e);
    }

    stats.prs.push({
      title: pr.title,
      url: pr.html_url,
      number: pr.number,
      linesAdded,
      linesDeleted,
      mergedAt: pr.merged_at,
    });
    stats.prSizeTotal += linesAdded + linesDeleted;
    stats.prSizeCount++;
  });

  let ownershipSource: GitHubStats['ownershipSource'] = 'commit-window';
  let treeLinesByLogin: Record<string, number> = {};
  let treeFilesByLogin: Record<string, Array<{ path: string; lines: number }>> =
    {};
  let treeTotalLines = 0;
  let treeFilesConsidered = 0;
  let treeFilesBlamed = 0;
  let treeFilesReused = 0;
  let treeFilesTruncated = false;
  let treeTruncated = false;
  let blamedFiles: FileOwnership[] = [];
  let unresolvedAuthors: string[] = [];
  let codeownersSummary: GitHubStats['codeownersDrift'];
  let ownershipTree: GitHubStats['ownershipTree'];
  let riskSummary: GitHubStats['knowledgeRisk'];

  try {
    const tree = await fetchRepoTree(owner, repo, branchSha, githubToken);
    treeTruncated = tree.truncated;
    const selection = selectBlameFiles(tree.blobs);
    treeFilesConsidered = selection.considered;
    treeFilesTruncated = selection.truncated || tree.truncated;
    const plan = planIncrementalBlame(selection.selected, options.cache ?? []);
    treeFilesReused = plan.reused.length;
    const shaByPath = Object.fromEntries(
      plan.stale
        .filter((file) => file.sha)
        .map((file) => [file.path, file.sha as string]),
    );
    const freshlyBlamed = await blameFiles(
      owner,
      repo,
      branchSha,
      plan.stale.map((file) => file.path),
      githubToken,
      shaByPath,
    );
    treeFilesBlamed = freshlyBlamed.length;
    blamedFiles = [...plan.reused, ...freshlyBlamed];

    const mailmapText = await fetchRepoTextFile(
      owner,
      repo,
      '.mailmap',
      branchSha,
      githubToken,
    );
    const mailmap = mailmapText ? parseMailmap(mailmapText) : [];
    const identities = new Map<string, ResolvedIdentity>();
    const unresolved = new Set<string>();
    for (const file of blamedFiles) {
      for (const range of file.ranges ?? []) {
        const raw = range.login;
        if (!raw || identities.has(raw)) continue;
        const resolved = resolveIdentity(
          { login: raw, name: range.name || raw, email: range.email || '' },
          mailmap,
        );
        identities.set(raw, resolved);
        if (resolved.unresolved && resolved.key) unresolved.add(resolved.key);
      }
      for (const login of Object.keys(file.linesByLogin)) {
        if (identities.has(login)) continue;
        const resolved = resolveIdentity(
          { login, name: login, email: '' },
          mailmap,
        );
        identities.set(login, resolved);
        if (resolved.unresolved && resolved.key) unresolved.add(resolved.key);
      }
    }
    blamedFiles = mergeLinesByIdentity(blamedFiles, identities).map(
      (file, index) => ({
        ...blamedFiles[index],
        ...file,
      }),
    );
    unresolvedAuthors = [...unresolved].sort();

    const aggregated = aggregateTreeOwnership(blamedFiles);
    treeLinesByLogin = aggregated.linesByLogin;
    treeFilesByLogin = aggregated.filesByLogin;
    treeTotalLines = aggregated.totalLines;
    const treeModel = buildOwnershipTree(blamedFiles);
    ownershipTree = treeModel;
    riskSummary = knowledgeRisk(
      Object.entries(treeLinesByLogin).map(([username, productionLOC]) => ({
        username,
        productionLOC,
      })),
      flattenDirectories(treeModel),
    );

    const codeownersText =
      (await fetchRepoTextFile(
        owner,
        repo,
        '.github/CODEOWNERS',
        branchSha,
        githubToken,
      )) ||
      (await fetchRepoTextFile(
        owner,
        repo,
        'CODEOWNERS',
        branchSha,
        githubToken,
      )) ||
      (await fetchRepoTextFile(
        owner,
        repo,
        'docs/CODEOWNERS',
        branchSha,
        githubToken,
      ));
    codeownersSummary = codeownersDrift(
      blamedFiles,
      codeownersText ? parseCodeowners(codeownersText) : null,
    );

    if (treeTotalLines > 0) {
      ownershipSource = 'current-tree';
      for (const login of Object.keys(treeLinesByLogin)) {
        if (isBotAuthor(login)) continue;
        ensureContributor(contributorStats, login);
      }
    }
  } catch (error) {
    console.error('Current-tree ownership failed, using commit window:', error);
  }

  const commitAdditionTotal = Array.from(contributorStats.values()).reduce(
    (sum, stat) => sum + stat.additions,
    0,
  );
  const totalLOC =
    ownershipSource === 'current-tree' ? treeTotalLines : commitAdditionTotal;

  const contributors = Array.from(contributorStats.entries())
    .map(([username, stats]) => {
      const productionLOC =
        ownershipSource === 'current-tree'
          ? treeLinesByLogin[username] ?? 0
          : stats.additions;
      const percentShare = totalLOC > 0 ? (productionLOC / totalLOC) * 100 : 0;
      const mergeRate =
        stats.prsClosed > 0 ? stats.prsMerged / stats.prsClosed : 0;
      const avgPrSize =
        stats.prSizeCount > 0 ? stats.prSizeTotal / stats.prSizeCount : 0;
      const avgTimeToMergeHours =
        stats.prMergeTimeCount > 0
          ? stats.prMergeTimeTotalMs / stats.prMergeTimeCount / 3600000
          : 0;
      const lastActivityAt =
        stats.lastCommitAt && stats.lastPrMergedAt
          ? stats.lastCommitAt > stats.lastPrMergedAt
            ? stats.lastCommitAt
            : stats.lastPrMergedAt
          : stats.lastCommitAt || stats.lastPrMergedAt || null;
      const firstActivityAt =
        stats.firstCommitAt && stats.firstPrMergedAt
          ? stats.firstCommitAt < stats.firstPrMergedAt
            ? stats.firstCommitAt
            : stats.firstPrMergedAt
          : stats.firstCommitAt || stats.firstPrMergedAt || null;
      const recentPRs = [...stats.prs]
        .sort(
          (a, b) =>
            new Date(b.mergedAt).getTime() - new Date(a.mergedAt).getTime(),
        )
        .slice(0, 3);

      return {
        id: username,
        username,
        displayName: null as string | null,
        avatarUrl: `https://github.com/${username}.png`,
        productionLOC,
        percentShare: Math.round(percentShare * 10) / 10,
        commits: stats.commits,
        additions: stats.additions,
        deletions: stats.deletions,
        filesTouchedCount: stats.files.size,
        prsMerged: stats.prsMerged,
        prsClosed: stats.prsClosed,
        prMergeRate: Math.round(mergeRate * 1000) / 10,
        avgPrSize: Math.round(avgPrSize),
        avgTimeToMergeHours: Math.round(avgTimeToMergeHours * 10) / 10,
        lastActivityAt,
        firstActivityAt,
        recentCommits: stats.recentCommits,
        recentMergedPrs: stats.recentMergedPrs,
        recentPRs,
        contributions:
          contributorsData.find(
            (contributor: { login?: string }) => contributor.login === username,
          )?.contributions || 0,
        topFiles: topFilePaths(
          treeFilesByLogin[username],
          rankTouchedFiles(stats.files),
        ),
        survivingRatio:
          ownershipSource === 'current-tree'
            ? survivingRatio(productionLOC, stats.additions)
            : null,
        unresolved: unresolvedAuthors.includes(username),
      };
    })
    .filter((contributor) => contributor.productionLOC > 0 || contributor.commits > 0)
    .sort((a, b) => b.productionLOC - a.productionLOC)
    .slice(0, 12);

  await mapPool(contributors, 4, async (contributor) => {
    if (!/^[A-Za-z0-9-]+$/.test(contributor.username)) return;
    try {
      const user = await githubJson<{ name?: string | null }>(
        `${baseUrl}/users/${contributor.username}`,
        githubToken,
      );
      if (user.ok && user.data?.name) {
        contributor.displayName = user.data.name;
      }
    } catch {
      // Keep login-only labels if the users API fails.
    }
  });

  const syncCoverage: SyncCoverage = {
    commitsFetched: commitsPage.items.length,
    commitsTruncated: commitsPage.truncated,
    commitDetailsFetched: commitsForDetails.length,
    commitDetailsTruncated: commitsPage.items.length > COMMIT_DETAIL_LIMIT,
    pullRequestsFetched: prsPage.items.length,
    pullRequestsTruncated: prsPage.truncated,
    pullRequestDetailsFetched: prsToProcess.length,
    pullRequestDetailsTruncated: mergedPRs.length > PR_DETAIL_LIMIT,
    treeFilesConsidered,
    treeFilesBlamed,
    treeFilesReused,
    treeFilesTruncated,
    treeTruncated,
  };

  return {
    productionLOC: totalLOC,
    activeContributors: contributors.length,
    lastSync: new Date().toISOString(),
    contributors,
    ownershipSource,
    branch,
    commitSha: branchSha,
    githubRepoId: repoData.id,
    syncCoverage,
    repository,
    fileOwnership: blamedFiles.map((file) => ({
      path: file.path,
      blobSha: file.blobSha,
      linesByLogin: file.linesByLogin,
    })),
    ownershipTree,
    knowledgeRisk:
      riskSummary ??
      knowledgeRisk(
        contributors.map((contributor) => ({
          username: contributor.username,
          productionLOC: contributor.productionLOC,
        })),
      ),
    codeownersDrift: codeownersSummary,
    unresolvedAuthors,
  };
}

export async function fetchRepositoryDefaultBranch(
  owner: string,
  repo: string,
  githubToken: string,
): Promise<string> {
  const result = await githubJson<{ default_branch?: string }>(
    `https://api.github.com/repos/${owner}/${repo}`,
    githubToken,
  );
  if (!result.ok || !result.data?.default_branch) {
    throw new Error('Failed to fetch repository default branch');
  }
  return result.data.default_branch;
}

export async function fetchRepositoryBranches(
  owner: string,
  repo: string,
  githubToken: string,
): Promise<string[]> {
  const pages = await fetchPaginated<{ name: string }>(
    `https://api.github.com/repos/${owner}/${repo}/branches?per_page=100`,
    githubToken,
    5,
  );
  return pages.items.map((branch) => branch.name);
}
