import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import type { GitHubStats, GitHubStatsTrend } from '@/lib/types/github'
import type { SupabaseClient } from '@supabase/supabase-js'
import { verifyGitHubRepoAccess, canServeSharedSnapshot } from '@/lib/github/access'
import {
  applyContributorDeltas,
  loadContributorHistory,
  loadSharedSnapshot,
} from '@/lib/github/persist'
import { runRepoSync } from '@/lib/github/run-sync'

async function getStatsWithTrends(
  supabase: SupabaseClient,
  userId: string,
  owner: string,
  repo: string,
  branch: string,
  stats: GitHubStats
): Promise<GitHubStats> {
  const { data: snapshots } = await supabase
    .from('github_stats_snapshots')
    .select('production_loc, active_contributors, merged_prs_count, created_at')
    .eq('user_id', userId)
    .eq('owner', owner)
    .eq('repo', repo)
    .eq('branch', branch)
    .order('created_at', { ascending: false })
    .limit(30)

  const history = (snapshots ?? [])
    .slice()
    .reverse()
    .map((snapshot) => ({
      createdAt: snapshot.created_at,
      productionLOC: snapshot.production_loc,
      activeContributors: snapshot.active_contributors,
      mergedPrsCount: snapshot.merged_prs_count,
    }))

  const contributorHistory = await loadContributorHistory(
    supabase,
    userId,
    owner,
    repo,
    branch,
  )

  const withHistory = applyContributorDeltas({
    ...stats,
    snapshots: history,
    contributorHistory,
  })

  if (!snapshots || snapshots.length < 2) {
    return withHistory
  }

  const [curr, prev] = snapshots
  const productionLOCTrend = formatProductionLOCTrend(
    curr.production_loc,
    prev.production_loc
  )
  const activeContributorsTrend = formatActiveContributorsTrend(
    curr.active_contributors,
    prev.active_contributors
  )

  return {
    ...withHistory,
    productionLOCTrend: productionLOCTrend ?? undefined,
    activeContributorsTrend: activeContributorsTrend ?? undefined,
  }
}

function formatProductionLOCTrend(
  current: number,
  previous: number
): GitHubStatsTrend | null {
  if (previous === 0) return null
  const changePercent = ((current - previous) / previous) * 100
  const up = changePercent >= 0
  const sign = changePercent >= 0 ? '+' : ''
  return {
    value: `${sign}${changePercent.toFixed(1)}%`,
    up,
  }
}

function formatActiveContributorsTrend(
  current: number,
  previous: number
): GitHubStatsTrend | null {
  const delta = current - previous
  if (delta === 0) return null
  const up = delta > 0
  const sign = delta > 0 ? '+' : ''
  return {
    value: `${sign}${delta}`,
    up,
  }
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const owner = searchParams.get('owner') || ''
    const repo = searchParams.get('repo') || ''
    const branch = searchParams.get('branch') || 'main'
    const sync = searchParams.get('sync') === 'true'

    if (!owner || !repo) {
      return NextResponse.json(
        { error: 'owner and repo are required' },
        { status: 400 }
      )
    }

    const { data: { session } } = await supabase.auth.getSession()
    const providerToken = session?.provider_token
    const githubToken = providerToken || process.env.GITHUB_TOKEN

    if (!githubToken) {
      return NextResponse.json(
        { error: 'GitHub token is not available. Please reconnect your GitHub account or set GITHUB_TOKEN environment variable.' },
        { status: 400 }
      )
    }

    const access = await verifyGitHubRepoAccess(owner, repo, githubToken)
    if (!canServeSharedSnapshot(access)) {
      return NextResponse.json(
        { error: 'You do not have GitHub access to this repository.' },
        { status: 403 },
      )
    }

    if (!sync) {
      const { data: cached } = await supabase
        .from('github_stats')
        .select('stats')
        .eq('user_id', user.id)
        .eq('owner', owner)
        .eq('repo', repo)
        .eq('branch', branch)
        .maybeSingle()

      if (cached?.stats) {
        const statsWithTrends = await getStatsWithTrends(
          supabase,
          user.id,
          owner,
          repo,
          branch,
          cached.stats as GitHubStats
        )
        return NextResponse.json(statsWithTrends)
      }

      if (access.id) {
        const shared = await loadSharedSnapshot(access.id, branch)
        if (shared) {
          const statsWithTrends = await getStatsWithTrends(
            supabase,
            user.id,
            owner,
            repo,
            branch,
            shared,
          )
          return NextResponse.json(statsWithTrends)
        }
      }
    }

    const stats = await runRepoSync({
      supabase,
      user,
      owner,
      repo,
      branch,
      githubToken,
    })

    const statsWithTrends = await getStatsWithTrends(
      supabase,
      user.id,
      owner,
      repo,
      branch,
      stats
    )
    return NextResponse.json(statsWithTrends)
  } catch (error) {
    console.error('Error fetching GitHub stats:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch GitHub stats' },
      { status: 500 }
    )
  }
}
