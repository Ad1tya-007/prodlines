import type { FileOwnership } from '@/lib/github/tree-ownership';

export interface OwnershipNode {
  path: string;
  name: string;
  productionLOC: number;
  owners: Array<{ login: string; lines: number; share: number }>;
  children: OwnershipNode[];
  files: Array<{ path: string; linesByLogin: Record<string, number> }>;
}

function ownerShares(
  linesByLogin: Record<string, number>,
): Array<{ login: string; lines: number; share: number }> {
  const total = Object.values(linesByLogin).reduce((sum, lines) => sum + lines, 0);
  return Object.entries(linesByLogin)
    .map(([login, lines]) => ({
      login,
      lines,
      share: total > 0 ? Math.round((lines / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.lines - a.lines || a.login.localeCompare(b.login));
}

function addLines(
  target: Record<string, number>,
  source: Record<string, number>,
) {
  for (const [login, lines] of Object.entries(source)) {
    target[login] = (target[login] ?? 0) + lines;
  }
}

export function buildOwnershipTree(files: FileOwnership[]): OwnershipNode {
  const root: OwnershipNode = {
    path: '',
    name: '/',
    productionLOC: 0,
    owners: [],
    children: [],
    files: [],
  };
  const rootLines: Record<string, number> = {};

  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean);
    let node = root;
    addLines(rootLines, file.linesByLogin);
    root.productionLOC += Object.values(file.linesByLogin).reduce(
      (sum, lines) => sum + lines,
      0,
    );

    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const path = parts.slice(0, index + 1).join('/');
      if (isFile) {
        node.files.push({ path: file.path, linesByLogin: file.linesByLogin });
        return;
      }
      let child = node.children.find((entry) => entry.name === part);
      if (!child) {
        child = {
          path,
          name: part,
          productionLOC: 0,
          owners: [],
          children: [],
          files: [],
        };
        node.children.push(child);
      }
      child.productionLOC += Object.values(file.linesByLogin).reduce(
        (sum, lines) => sum + lines,
        0,
      );
      node = child;
    });
  }

  const fillOwners = (node: OwnershipNode, lines?: Record<string, number>) => {
    const totals: Record<string, number> = lines ? { ...lines } : {};
    if (!lines) {
      for (const file of node.files) addLines(totals, file.linesByLogin);
      for (const child of node.children) {
        fillOwners(child);
        for (const owner of child.owners) {
          totals[owner.login] = (totals[owner.login] ?? 0) + owner.lines;
        }
      }
    } else {
      for (const child of node.children) fillOwners(child);
    }
    node.owners = ownerShares(totals);
    node.children.sort(
      (a, b) => b.productionLOC - a.productionLOC || a.name.localeCompare(b.name),
    );
    node.files.sort((a, b) => a.path.localeCompare(b.path));
  };

  fillOwners(root, undefined);
  root.owners = ownerShares(rootLines);
  return root;
}

export function flattenDirectories(
  node: OwnershipNode,
  acc: Array<{
    path: string;
    productionLOC: number;
    owners: Array<{ login: string; lines: number }>;
  }> = [],
): Array<{
  path: string;
  productionLOC: number;
  owners: Array<{ login: string; lines: number }>;
}> {
  if (node.path) {
    acc.push({
      path: node.path,
      productionLOC: node.productionLOC,
      owners: node.owners.map((owner) => ({
        login: owner.login,
        lines: owner.lines,
      })),
    });
  }
  for (const child of node.children) flattenDirectories(child, acc);
  return acc;
}

export function treeTotalsMatchFiles(
  tree: OwnershipNode,
  files: FileOwnership[],
): boolean {
  const fileTotal = files.reduce(
    (sum, file) =>
      sum + Object.values(file.linesByLogin).reduce((inner, lines) => inner + lines, 0),
    0,
  );
  return tree.productionLOC === fileTotal;
}
