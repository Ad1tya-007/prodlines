import { useQuery } from '@tanstack/react-query';
import type { GitHubStats } from '@/lib/types/github';

async function fetchTeamStats(): Promise<GitHubStats> {
  const response = await fetch('/api/github/team-stats');
  if (!response.ok) {
    const errorData = await response
      .json()
      .catch(() => ({ error: 'Failed to fetch team stats' }));
    throw new Error(errorData.error || 'Failed to fetch team stats');
  }
  return response.json();
}

export function useTeamStats(enabled: boolean) {
  return useQuery({
    queryKey: ['github-team-stats'],
    queryFn: fetchTeamStats,
    enabled,
    staleTime: 3 * 60 * 1000,
  });
}
