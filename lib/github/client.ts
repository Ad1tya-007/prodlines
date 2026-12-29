export const GITHUB_API = 'https://api.github.com';

export function githubHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github.v3+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export function parseNextLink(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match?.[1]) return match[1];
  }
  return null;
}

export async function githubJson<T>(
  url: string,
  token: string,
): Promise<{ ok: boolean; status: number; data: T | null; next: string | null }> {
  const response = await fetch(url, { headers: githubHeaders(token) });
  const next = parseNextLink(response.headers.get('link'));
  if (!response.ok) {
    return { ok: false, status: response.status, data: null, next };
  }
  const data = (await response.json()) as T;
  return { ok: true, status: response.status, data, next };
}

export async function fetchPaginated<T>(
  firstUrl: string,
  token: string,
  maxPages: number,
): Promise<{ items: T[]; pagesFetched: number; truncated: boolean }> {
  const items: T[] = [];
  let url: string | null = firstUrl;
  let pagesFetched = 0;

  while (url && pagesFetched < maxPages) {
    const page: {
      ok: boolean;
      status: number;
      data: T[] | null;
      next: string | null;
    } = await githubJson<T[]>(url, token);
    pagesFetched += 1;
    if (!page.ok || !page.data) break;
    items.push(...page.data);
    url = page.next;
    if (page.data.length === 0) break;
  }

  return {
    items,
    pagesFetched,
    truncated: Boolean(url),
  };
}

export async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index]!, index);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(items.length, 1)) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

export async function githubGraphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) {
    throw new Error(`GitHub GraphQL failed: ${response.status}`);
  }
  const payload = (await response.json()) as {
    data?: T;
    errors?: Array<{ message: string }>;
  };
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((error) => error.message).join('; '));
  }
  if (!payload.data) {
    throw new Error('GitHub GraphQL returned no data');
  }
  return payload.data;
}
