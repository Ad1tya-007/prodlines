/** Share of lines added in the commit window that still survive, 0-100. */
export function survivingRatio(
  productionLOC: number,
  additions: number,
): number | null {
  if (!Number.isFinite(productionLOC) || !Number.isFinite(additions)) {
    return null;
  }
  if (additions <= 0) return null;
  const surviving = Math.min(Math.max(productionLOC, 0), additions);
  const ratio = (surviving / additions) * 100;
  return Math.round(Math.min(100, Math.max(0, ratio)) * 10) / 10;
}
