export type SyncFrequency = 'realtime' | 'hourly' | 'daily' | 'weekly';

const FREQUENCY_MS: Record<SyncFrequency, number> = {
  realtime: 15 * 60 * 1000,
  hourly: 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
};

export function isSyncDue(
  lastSyncedAt: string | null | undefined,
  frequency: string,
  now = Date.now(),
): boolean {
  const windowMs =
    FREQUENCY_MS[frequency as SyncFrequency] ?? FREQUENCY_MS.hourly;
  if (!lastSyncedAt) return true;
  const last = new Date(lastSyncedAt).getTime();
  if (Number.isNaN(last)) return true;
  return now - last >= windowMs;
}

export function leaseExpired(
  leaseUntil: string | null | undefined,
  now = Date.now(),
): boolean {
  if (!leaseUntil) return true;
  const lease = new Date(leaseUntil).getTime();
  if (Number.isNaN(lease)) return true;
  return lease <= now;
}
