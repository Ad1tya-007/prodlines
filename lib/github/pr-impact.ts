export interface FileBlameState {
  path: string;
  linesByLogin: Record<string, number>;
}

export interface PullRequestFileDelta {
  filename: string;
  additions: number;
  deletions: number;
  status?: string;
}

export interface OwnershipImpact {
  productionLOC: number;
  contributors: Array<{
    username: string;
    productionLOC: number;
    percentShare: number;
    delta: number;
  }>;
}

function cloneOwnership(files: FileBlameState[]): Map<string, Record<string, number>> {
  const map = new Map<string, Record<string, number>>();
  for (const file of files) {
    map.set(file.path, { ...file.linesByLogin });
  }
  return map;
}

function totals(map: Map<string, Record<string, number>>): Record<string, number> {
  const linesByLogin: Record<string, number> = {};
  for (const file of map.values()) {
    for (const [login, lines] of Object.entries(file)) {
      linesByLogin[login] = (linesByLogin[login] ?? 0) + Math.max(0, lines);
    }
  }
  return linesByLogin;
}

function removeLines(
  linesByLogin: Record<string, number>,
  deletions: number,
): void {
  let remaining = Math.max(0, deletions);
  const ranked = Object.entries(linesByLogin).sort((a, b) => b[1] - a[1]);
  for (const [login, lines] of ranked) {
    if (remaining <= 0) break;
    const take = Math.min(lines, remaining);
    linesByLogin[login] = lines - take;
    remaining -= take;
  }
}

export function applyDiffToOwnership(
  files: FileBlameState[],
  deltas: PullRequestFileDelta[],
  author: string,
): OwnershipImpact {
  const before = totals(cloneOwnership(files));
  const next = cloneOwnership(files);

  for (const delta of deltas) {
    const current = next.get(delta.filename) ?? {};
    if (delta.status === 'removed') {
      next.delete(delta.filename);
      continue;
    }
    if (delta.deletions > 0) {
      removeLines(current, delta.deletions);
    }
    if (delta.additions > 0 && author) {
      current[author] = (current[author] ?? 0) + delta.additions;
    }
    next.set(delta.filename, current);
  }

  const after = totals(next);
  const productionLOC = Object.values(after).reduce((sum, lines) => sum + lines, 0);
  const logins = new Set([...Object.keys(before), ...Object.keys(after)]);
  const contributors = [...logins]
    .map((username) => {
      const productionLOCForUser = after[username] ?? 0;
      return {
        username,
        productionLOC: productionLOCForUser,
        percentShare:
          productionLOC > 0
            ? Math.round((productionLOCForUser / productionLOC) * 1000) / 10
            : 0,
        delta: productionLOCForUser - (before[username] ?? 0),
      };
    })
    .filter((contributor) => contributor.productionLOC > 0 || contributor.delta !== 0)
    .sort((a, b) => b.productionLOC - a.productionLOC);

  return { productionLOC, contributors };
}
