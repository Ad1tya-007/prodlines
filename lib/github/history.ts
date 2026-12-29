export const COMMIT_PAGE_SIZE = 100;
export const COMMIT_MAX_PAGES = 5;
export const COMMIT_DETAIL_LIMIT = 200;
export const PR_PAGE_SIZE = 100;
export const PR_MAX_PAGES = 5;
export const PR_DETAIL_LIMIT = 100;

export function rankTouchedFiles(
  counts: Map<string, number> | Record<string, number>,
  limit = 5,
): string[] {
  const entries =
    counts instanceof Map ? [...counts.entries()] : Object.entries(counts);
  return entries
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([path]) => path);
}

export function isBotAuthor(author: string | undefined | null): boolean {
  if (!author) return true;
  const lower = author.toLowerCase();
  return lower.includes('[bot]') || lower.endsWith('bot');
}
