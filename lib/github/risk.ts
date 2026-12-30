export interface OwnershipShare {
  username: string;
  productionLOC: number;
}

export interface DirectoryOwnerShare {
  path: string;
  productionLOC: number;
  owners: Array<{ login: string; lines: number }>;
}

export interface KnowledgeRisk {
  busFactor: number;
  herfindahl: number;
  soleOwnerDirectories: string[];
}

export function busFactor(
  contributors: OwnershipShare[],
  coverage = 0.5,
): number {
  const ranked = contributors
    .filter((contributor) => contributor.productionLOC > 0)
    .sort((a, b) => b.productionLOC - a.productionLOC);
  const total = ranked.reduce((sum, contributor) => sum + contributor.productionLOC, 0);
  if (total <= 0) return 0;

  let covered = 0;
  let count = 0;
  for (const contributor of ranked) {
    covered += contributor.productionLOC;
    count += 1;
    if (covered / total >= coverage) return count;
  }
  return count;
}

export function herfindahlIndex(contributors: OwnershipShare[]): number {
  const total = contributors.reduce(
    (sum, contributor) => sum + Math.max(0, contributor.productionLOC),
    0,
  );
  if (total <= 0) return 0;
  const hhi = contributors.reduce((sum, contributor) => {
    const share = Math.max(0, contributor.productionLOC) / total;
    return sum + share * share;
  }, 0);
  return Math.round(hhi * 1000) / 1000;
}

export function soleOwnerDirectories(
  directories: DirectoryOwnerShare[],
): string[] {
  return directories
    .filter((directory) => {
      const owners = directory.owners.filter((owner) => owner.lines > 0);
      return directory.productionLOC > 0 && owners.length === 1;
    })
    .map((directory) => directory.path)
    .sort((a, b) => a.localeCompare(b));
}

export function knowledgeRisk(
  contributors: OwnershipShare[],
  directories: DirectoryOwnerShare[] = [],
): KnowledgeRisk {
  return {
    busFactor: busFactor(contributors),
    herfindahl: herfindahlIndex(contributors),
    soleOwnerDirectories: soleOwnerDirectories(directories),
  };
}
