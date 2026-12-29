import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { trackedBranch } from '@/lib/github/branch';
import { mergeTeamStats } from '@/lib/github/team';
import type { GitHubStats, TeamRepoSummary } from '@/lib/types/github';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: repositories, error } = await supabase
      .from('repositories')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const entries: Array<{ stats: GitHubStats; summary: TeamRepoSummary }> = [];

    for (const repository of repositories ?? []) {
      const branch = trackedBranch(repository);
      const { data: cached } = await supabase
        .from('github_stats')
        .select('stats')
        .eq('user_id', user.id)
        .eq('owner', repository.owner)
        .eq('repo', repository.name)
        .eq('branch', branch)
        .maybeSingle();

      const stats = (cached?.stats as GitHubStats | undefined) ?? null;
      const summary: TeamRepoSummary = {
        owner: repository.owner,
        name: repository.name,
        fullName: repository.full_name,
        language: repository.language,
        stars: repository.stars ?? 0,
        productionLOC: stats?.productionLOC ?? 0,
        activeContributors: stats?.activeContributors ?? 0,
        branch,
        synced: Boolean(stats),
      };

      if (stats) {
        entries.push({ stats, summary });
      } else {
        entries.push({
          stats: {
            productionLOC: 0,
            activeContributors: 0,
            lastSync: repository.last_synced_at || new Date(0).toISOString(),
            contributors: [],
          },
          summary,
        });
      }
    }

    return NextResponse.json(mergeTeamStats(entries));
  } catch (error) {
    console.error('Error fetching team stats:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to fetch team stats',
      },
      { status: 500 },
    );
  }
}
