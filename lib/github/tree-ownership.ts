import { githubGraphql, githubJson } from './client';

export const MAX_BLAME_FILES = 120;
export const MAX_FILE_BYTES = 250_000;
export const BLAME_BATCH_SIZE = 5;

const SKIP_DIR_PARTS = [
  'node_modules/',
  'dist/',
  'build/',
  'vendor/',
  '.git/',
  'coverage/',
  '.next/',
];

const SKIP_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
  'ico',
  'pdf',
  'woff',
  'woff2',
  'ttf',
  'eot',
  'mp4',
  'zip',
  'gz',
  'lock',
  'map',
]);

const SOURCE_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'go',
  'rs',
  'java',
  'kt',
  'rb',
  'php',
  'c',
  'h',
  'cpp',
  'cc',
  'cs',
  'swift',
  'scala',
  'vue',
  'svelte',
  'css',
  'scss',
  'html',
  'md',
  'sql',
  'sh',
  'yml',
  'yaml',
  'json',
  'toml',
]);

export interface GitTreeBlob {
  path: string;
  type: string;
  size?: number;
  sha?: string;
}

export interface BlameRange {
  startingLine: number;
  endingLine: number;
  login: string;
  name?: string;
  email?: string;
}

export interface FileOwnership {
  path: string;
  blobSha?: string;
  linesByLogin: Record<string, number>;
  ranges?: BlameRange[];
}

export interface CachedFileOwnership {
  path: string;
  blobSha: string;
  linesByLogin: Record<string, number>;
  ranges?: BlameRange[];
}

export function isProductionSourceFile(path: string, size = 0): boolean {
  if (size > MAX_FILE_BYTES) return false;
  if (SKIP_DIR_PARTS.some((part) => path.includes(part))) return false;
  const base = path.split('/').pop() ?? path;
  if (
    base === 'package-lock.json' ||
    base === 'yarn.lock' ||
    base === 'pnpm-lock.yaml'
  ) {
    return false;
  }
  const ext = base.includes('.') ? base.split('.').pop()?.toLowerCase() : '';
  if (!ext) return false;
  if (SKIP_EXTENSIONS.has(ext)) return false;
  return SOURCE_EXTENSIONS.has(ext);
}

export function selectBlameFiles(blobs: GitTreeBlob[]): {
  selected: GitTreeBlob[];
  considered: number;
  truncated: boolean;
} {
  const source = blobs.filter(
    (blob) =>
      blob.type === 'blob' && isProductionSourceFile(blob.path, blob.size ?? 0),
  );
  const ranked = [...source].sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
  return {
    selected: ranked.slice(0, MAX_BLAME_FILES),
    considered: source.length,
    truncated: source.length > MAX_BLAME_FILES,
  };
}

export function linesInRange(range: BlameRange): number {
  return Math.max(0, range.endingLine - range.startingLine + 1);
}

export function ownershipFromBlame(
  path: string,
  ranges: BlameRange[],
  blobSha?: string,
): FileOwnership {
  const linesByLogin: Record<string, number> = {};
  for (const range of ranges) {
    if (!range.login) continue;
    linesByLogin[range.login] =
      (linesByLogin[range.login] ?? 0) + linesInRange(range);
  }
  return { path, blobSha, linesByLogin, ranges };
}

export function planIncrementalBlame(
  selected: GitTreeBlob[],
  cache: CachedFileOwnership[],
): {
  reused: FileOwnership[];
  stale: GitTreeBlob[];
} {
  const byPath = new Map(cache.map((entry) => [entry.path, entry]));
  const reused: FileOwnership[] = [];
  const stale: GitTreeBlob[] = [];

  for (const file of selected) {
    const cached = byPath.get(file.path);
    if (cached && file.sha && cached.blobSha === file.sha) {
      reused.push({
        path: file.path,
        blobSha: file.sha,
        linesByLogin: cached.linesByLogin,
        ranges: cached.ranges,
      });
    } else {
      stale.push(file);
    }
  }

  return { reused, stale };
}

export function aggregateTreeOwnership(files: FileOwnership[]): {
  linesByLogin: Record<string, number>;
  filesByLogin: Record<string, Array<{ path: string; lines: number }>>;
  totalLines: number;
} {
  const linesByLogin: Record<string, number> = {};
  const filesByLogin: Record<string, Array<{ path: string; lines: number }>> =
    {};
  let totalLines = 0;

  for (const file of files) {
    for (const [login, lines] of Object.entries(file.linesByLogin)) {
      linesByLogin[login] = (linesByLogin[login] ?? 0) + lines;
      totalLines += lines;
      if (!filesByLogin[login]) filesByLogin[login] = [];
      filesByLogin[login].push({ path: file.path, lines });
    }
  }

  for (const login of Object.keys(filesByLogin)) {
    filesByLogin[login] = filesByLogin[login]!
      .sort((a, b) => b.lines - a.lines)
      .slice(0, 8);
  }

  return { linesByLogin, filesByLogin, totalLines };
}

export function topFilePaths(
  files: Array<{ path: string; lines: number }> | undefined,
  fallback: string[] = [],
): string[] {
  if (files && files.length > 0) {
    return files.slice(0, 5).map((file) => file.path);
  }
  return fallback.slice(0, 5);
}

interface TreeResponse {
  truncated: boolean;
  tree: GitTreeBlob[];
}

export async function fetchRepoTree(
  owner: string,
  repo: string,
  sha: string,
  token: string,
): Promise<{ blobs: GitTreeBlob[]; truncated: boolean }> {
  const result = await githubJson<TreeResponse>(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`,
    token,
  );
  if (!result.ok || !result.data) {
    throw new Error(`Failed to fetch repository tree: ${result.status}`);
  }
  return {
    blobs: result.data.tree ?? [],
    truncated: Boolean(result.data.truncated),
  };
}

function blameQuery(paths: string[]): string {
  const fields = paths
    .map(
      (path, index) => `
      f${index}: blame(path: ${JSON.stringify(path)}) {
        ranges {
          startingLine
          endingLine
          commit {
            author {
              name
              email
              user { login }
            }
          }
        }
      }`,
    )
    .join('\n');

  return `
    query($owner: String!, $name: String!, $expression: String!) {
      repository(owner: $owner, name: $name) {
        object(expression: $expression) {
          ... on Commit {
            ${fields}
          }
        }
      }
    }
  `;
}

export async function blameFiles(
  owner: string,
  repo: string,
  ref: string,
  paths: string[],
  token: string,
  shaByPath: Record<string, string> = {},
): Promise<FileOwnership[]> {
  const ownership: FileOwnership[] = [];

  for (let i = 0; i < paths.length; i += BLAME_BATCH_SIZE) {
    const batch = paths.slice(i, i + BLAME_BATCH_SIZE);
    try {
      const data = await githubGraphql<{
        repository?: {
          object?: Record<
            string,
            {
              ranges?: Array<{
                startingLine: number;
                endingLine: number;
                commit?: {
                  author?: {
                    name?: string;
                    email?: string;
                    user?: { login?: string };
                  };
                };
              }>;
            }
          >;
        };
      }>(token, blameQuery(batch), {
        owner,
        name: repo,
        expression: ref,
      });

      const commit = data.repository?.object ?? {};
      batch.forEach((path, index) => {
        const ranges = commit[`f${index}`]?.ranges ?? [];
        ownership.push(
          ownershipFromBlame(
            path,
            ranges.map((range) => {
              const name = range.commit?.author?.name || '';
              const email = range.commit?.author?.email || '';
              const login = range.commit?.author?.user?.login || name || email;
              return {
                startingLine: range.startingLine,
                endingLine: range.endingLine,
                login,
                name,
                email,
              };
            }),
            shaByPath[path],
          ),
        );
      });
    } catch (error) {
      console.error('Blame batch failed:', error);
    }
  }

  return ownership;
}

export async function fetchRepoTextFile(
  owner: string,
  repo: string,
  path: string,
  ref: string,
  token: string,
): Promise<string | null> {
  const result = await githubJson<{
    encoding?: string;
    content?: string;
  }>(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`,
    token,
  );
  if (!result.ok || !result.data?.content) return null;
  if (result.data.encoding === 'base64') {
    return Buffer.from(result.data.content.replace(/\n/g, ''), 'base64').toString(
      'utf8',
    );
  }
  return result.data.content;
}
