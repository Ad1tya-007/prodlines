import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { verifyGitHubRepoAccess, canServeSharedSnapshot } from '@/lib/github/access';
import { applyDiffToOwnership } from '@/lib/github/pr-impact';
import { fetchPaginated, githubJson } from '@/lib/github/client';
import type { GitHubStats } from '@/lib/types/github';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const owner = searchParams.get('owner') || '';
    const repo = searchParams.get('repo') || '';
    const branch = searchParams.get('branch') || 'main';
    const number = searchParams.get('number');

    if (!owner || !repo) {
      return NextResponse.json(
        { error: 'owner and repo are required' },
        { status: 400 },
      );
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const githubToken = session?.provider_token || process.env.GITHUB_TOKEN;
    if (!githubToken) {
      return NextResponse.json(
        { error: 'GitHub token is not available.' },
        { status: 400 },
      );
    }

    const access = await verifyGitHubRepoAccess(owner, repo, githubToken);
    if (!canServeSharedSnapshot(access)) {
      return NextResponse.json(
        { error: 'You do not have GitHub access to this repository.' },
        { status: 403 },
      );
    }

    const { data: cached } = await supabase
      .from('github_stats')
      .select('stats')
      .eq('user_id', user.id)
      .eq('owner', owner)
      .eq('repo', repo)
      .eq('branch', branch)
      .maybeSingle();
    const stats = cached?.stats as GitHubStats | undefined;
    const files = stats?.fileOwnership ?? [];

    if (!number) {
      const pulls = await fetchPaginated<{
        number: number;
        title: string;
        html_url: string;
        user?: { login?: string };
      }>(
        `https://api.github.com/repos/${owner}/${repo}/pulls?state=open&base=${encodeURIComponent(branch)}&per_page=20`,
        githubToken,
        1,
      );
      return NextResponse.json({
        pulls: pulls.items.map((pull) => ({
          number: pull.number,
          title: pull.title,
          url: pull.html_url,
          author: pull.user?.login ?? '',
        })),
      });
    }

    const pr = await githubJson<{
      number: number;
      title: string;
      user?: { login?: string };
    }>(
      `https://api.github.com/repos/${owner}/${repo}/pulls/${number}`,
      githubToken,
    );
    if (!pr.ok || !pr.data) {
      return NextResponse.json({ error: 'Pull request not found' }, { status: 404 });
    }

    const filesPage = await fetchPaginated<{
      filename: string;
      additions: number;
      deletions: number;
      status?: string;
    }>(
      `https://api.github.com/repos/${owner}/${repo}/pulls/${number}/files?per_page=100`,
      githubToken,
      3,
    );

    const impact = applyDiffToOwnership(
      files,
      filesPage.items,
      pr.data.user?.login ?? '',
    );

    return NextResponse.json({
      number: pr.data.number,
      title: pr.data.title,
      author: pr.data.user?.login ?? '',
      impact,
    });
  } catch (error) {
    console.error('Error computing PR impact:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to compute PR impact',
      },
      { status: 500 },
    );
  }
}
