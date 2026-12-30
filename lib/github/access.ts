import { githubJson } from '@/lib/github/client';

export interface RepoAccess {
  ok: boolean;
  status: number;
  private: boolean;
  id: number | null;
  defaultBranch: string | null;
}

export async function verifyGitHubRepoAccess(
  owner: string,
  repo: string,
  token: string,
): Promise<RepoAccess> {
  const result = await githubJson<{
    id?: number;
    private?: boolean;
    default_branch?: string;
  }>(`https://api.github.com/repos/${owner}/${repo}`, token);

  return {
    ok: result.ok,
    status: result.status,
    private: Boolean(result.data?.private),
    id: result.data?.id ?? null,
    defaultBranch: result.data?.default_branch ?? null,
  };
}

export function canServeSharedSnapshot(access: RepoAccess): boolean {
  return access.ok && access.id !== null;
}

export function canServePublicSnapshot(access: RepoAccess): boolean {
  return access.ok && access.private === false;
}
