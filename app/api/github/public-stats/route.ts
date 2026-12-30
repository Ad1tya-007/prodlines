import { NextResponse } from 'next/server';
import {
  fetchGitHubStats,
  fetchRepositoryDefaultBranch,
} from '@/lib/github/stats';
import { recordPublicSnapshot } from '@/lib/github/public-snapshots';
import {
  canServePublicSnapshot,
  verifyGitHubRepoAccess,
} from '@/lib/github/access';
import {
  loadPublicSharedSnapshot,
  recordPublicSnapshotRow,
  loadPublicSnapshotHistory,
  saveOwnershipCache,
  saveSharedSnapshot,
  loadOwnershipCache,
} from '@/lib/github/persist';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const owner = searchParams.get('owner') || '';
    const repo = searchParams.get('repo') || '';
    const requestedBranch = searchParams.get('branch');
    const refresh = searchParams.get('refresh') === 'true';

    if (!owner || !repo) {
      return NextResponse.json(
        { error: 'owner and repo are required' },
        { status: 400 },
      );
    }

    const githubToken = process.env.GITHUB_TOKEN;

    if (!githubToken) {
      return NextResponse.json(
        { error: 'GitHub token is not configured on the server.' },
        { status: 500 },
      );
    }

    try {
      const access = await verifyGitHubRepoAccess(owner, repo, githubToken);
      if (!access.ok) {
        return NextResponse.json(
          {
            error:
              'Repository not found or is private. Please ensure the repository is public and the URL is correct.',
            code: 'REPO_NOT_FOUND_OR_PRIVATE',
          },
          { status: 404 },
        );
      }
      if (!canServePublicSnapshot(access)) {
        return NextResponse.json(
          {
            error:
              'This repository is private. Only public repositories can be viewed without authentication.',
            code: 'PRIVATE_REPO',
          },
          { status: 403 },
        );
      }

      const branch =
        requestedBranch ||
        access.defaultBranch ||
        (await fetchRepositoryDefaultBranch(owner, repo, githubToken));

      const cached = await loadPublicSharedSnapshot(owner, repo, branch);
      if (cached?.private) {
        return NextResponse.json(
          {
            error:
              'This repository is private. Only public repositories can be viewed without authentication.',
            code: 'PRIVATE_REPO',
          },
          { status: 403 },
        );
      }

      const cacheFresh =
        cached?.stats?.lastSync &&
        Date.now() - new Date(cached.stats.lastSync).getTime() < 5 * 60 * 1000;

      let stats = !refresh && cacheFresh ? cached!.stats : null;
      if (!stats) {
        let cache: Awaited<ReturnType<typeof loadOwnershipCache>> = [];
        try {
          cache = await loadOwnershipCache(
            createAdminClient(),
            access.id ?? undefined,
            owner,
            repo,
            branch,
          );
        } catch {
          cache = [];
        }
        stats = await fetchGitHubStats(owner, repo, branch, githubToken, {
          cache,
        });
        await saveOwnershipCache(stats, owner, repo, branch);
        await saveSharedSnapshot(
          {
            ...stats,
            repository: stats.repository
              ? { ...stats.repository, private: false }
              : stats.repository,
          },
          owner,
          repo,
          branch,
        );
      }

      const dbSnapshots =
        !refresh && cacheFresh
          ? await loadPublicSnapshotHistory(owner, repo, branch)
          : await recordPublicSnapshotRow(owner, repo, branch, stats);
      const snapshots =
        dbSnapshots ?? recordPublicSnapshot(owner, repo, branch, stats);
      return NextResponse.json({ ...stats, snapshots, branch });
    } catch (error) {
      if (error instanceof Error) {
        if (
          error.message.includes('404') ||
          error.message.includes('Not Found')
        ) {
          return NextResponse.json(
            {
              error:
                'Repository not found or is private. Please ensure the repository is public and the URL is correct.',
              code: 'REPO_NOT_FOUND_OR_PRIVATE',
            },
            { status: 404 },
          );
        }

        if (
          error.message.includes('403') ||
          error.message.includes('Forbidden')
        ) {
          return NextResponse.json(
            {
              error:
                'This repository is private. Only public repositories can be viewed without authentication.',
              code: 'PRIVATE_REPO',
            },
            { status: 403 },
          );
        }
      }

      throw error;
    }
  } catch (error) {
    console.error('Error fetching public GitHub stats:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to fetch GitHub stats',
        code: 'FETCH_ERROR',
      },
      { status: 500 },
    );
  }
}
