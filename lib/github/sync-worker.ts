import { createAdminClient } from '@/lib/supabase/admin';
import { runRepoSync } from '@/lib/github/run-sync';
import { isSyncDue, leaseExpired } from '@/lib/github/sync-schedule';
import { hasRateLimitBudget, getLastRateLimit } from '@/lib/github/client';
import { trackedBranch } from '@/lib/github/branch';

const LEASE_MS = 2 * 60 * 1000;
const MAX_JOBS = 5;

export async function enqueueDueSyncJobs(): Promise<number> {
  const admin = createAdminClient();
  const { data: settings } = await admin
    .from('user_settings')
    .select('id, auto_sync, sync_frequency')
    .eq('auto_sync', true);

  let queued = 0;
  for (const setting of settings ?? []) {
    const { data: repositories } = await admin
      .from('repositories')
      .select('*')
      .eq('user_id', setting.id)
      .eq('is_active', true);

    for (const repository of repositories ?? []) {
      const branch = trackedBranch(repository);
      if (!isSyncDue(repository.last_synced_at, setting.sync_frequency)) {
        continue;
      }
      const { data: existing } = await admin
        .from('sync_jobs')
        .select('id, status, lease_until')
        .eq('user_id', setting.id)
        .eq('owner', repository.owner)
        .eq('repo', repository.name)
        .eq('branch', branch)
        .in('status', ['queued', 'running'])
        .maybeSingle();
      if (existing && (existing.status === 'queued' || !leaseExpired(existing.lease_until))) {
        continue;
      }
      await admin.from('sync_jobs').insert({
        user_id: setting.id,
        owner: repository.owner,
        repo: repository.name,
        branch,
        status: 'queued',
        trigger: 'schedule',
      });
      queued += 1;
    }
  }
  return queued;
}

export async function processSyncJobs(): Promise<{
  processed: number;
  failed: number;
}> {
  const admin = createAdminClient();
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error('GITHUB_TOKEN is required for scheduled sync');
  }

  const { data: jobs } = await admin
    .from('sync_jobs')
    .select('*')
    .in('status', ['queued', 'running'])
    .order('created_at', { ascending: true })
    .limit(MAX_JOBS);

  let processed = 0;
  let failed = 0;

  for (const job of jobs ?? []) {
    if (job.status === 'running' && !leaseExpired(job.lease_until)) continue;
    if (!hasRateLimitBudget(25)) break;

    const leaseUntil = new Date(Date.now() + LEASE_MS).toISOString();
    await admin
      .from('sync_jobs')
      .update({
        status: 'running',
        lease_until: leaseUntil,
        started_at: new Date().toISOString(),
        attempts: (job.attempts ?? 0) + 1,
        progress: 'Sync started',
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);

    try {
      const { data: userData } = await admin.auth.admin.getUserById(job.user_id);
      await runRepoSync({
        supabase: admin,
        user: { id: job.user_id, email: userData.user?.email },
        owner: job.owner,
        repo: job.repo,
        branch: job.branch,
        githubToken: token,
      });
      await admin
        .from('sync_jobs')
        .update({
          status: 'succeeded',
          progress: 'Sync complete',
          rate_limit_remaining: getLastRateLimit().remaining,
          finished_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.id);
      processed += 1;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : 'Sync failed';
      const retry = (job.attempts ?? 0) + 1 < 3;
      await admin
        .from('sync_jobs')
        .update({
          status: retry ? 'queued' : 'failed',
          error: message,
          progress: retry ? 'Retry scheduled' : 'Failed',
          finished_at: retry ? null : new Date().toISOString(),
          lease_until: retry
            ? new Date(Date.now() + 60_000).toISOString()
            : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.id);
    }
  }

  return { processed, failed };
}
