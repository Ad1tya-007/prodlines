import { NextResponse } from 'next/server';
import {
  fetchRepositoryBranches,
  fetchRepositoryDefaultBranch,
} from '@/lib/github/stats';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const owner = searchParams.get('owner') || '';
    const repo = searchParams.get('repo') || '';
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

    const [branches, defaultBranch] = await Promise.all([
      fetchRepositoryBranches(owner, repo, githubToken),
      fetchRepositoryDefaultBranch(owner, repo, githubToken),
    ]);

    return NextResponse.json({ branches, defaultBranch });
  } catch (error) {
    console.error('Error fetching public branches:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to fetch branches',
      },
      { status: 500 },
    );
  }
}
