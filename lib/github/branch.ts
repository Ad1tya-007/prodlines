export function trackedBranch(repo: {
  production_branch?: string | null;
  default_branch?: string | null;
}): string {
  return repo.production_branch || repo.default_branch || 'main';
}
