-- Incremental blame cache, shared snapshots, contributor history, sync jobs.

CREATE TABLE IF NOT EXISTS public.file_ownership_cache (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  github_repo_id BIGINT NOT NULL,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  branch TEXT NOT NULL,
  path TEXT NOT NULL,
  blob_sha TEXT NOT NULL,
  lines_by_login JSONB NOT NULL DEFAULT '{}'::jsonb,
  ranges JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  UNIQUE (github_repo_id, branch, path)
);

CREATE INDEX IF NOT EXISTS file_ownership_cache_lookup_idx
  ON public.file_ownership_cache (github_repo_id, branch);

ALTER TABLE public.file_ownership_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read ownership cache for connected repos"
  ON public.file_ownership_cache FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.repositories r
      WHERE r.user_id = auth.uid()
        AND r.github_repo_id = file_ownership_cache.github_repo_id
        AND COALESCE(r.is_active, true) = true
    )
  );

GRANT SELECT ON public.file_ownership_cache TO authenticated;

CREATE TABLE IF NOT EXISTS public.shared_repo_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  github_repo_id BIGINT NOT NULL,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  branch TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  private BOOLEAN NOT NULL DEFAULT false,
  stats JSONB NOT NULL,
  file_ownership JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  UNIQUE (github_repo_id, branch)
);

CREATE INDEX IF NOT EXISTS shared_repo_snapshots_owner_repo_idx
  ON public.shared_repo_snapshots (owner, repo, branch);

ALTER TABLE public.shared_repo_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read shared snapshots for connected repos"
  ON public.shared_repo_snapshots FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.repositories r
      WHERE r.user_id = auth.uid()
        AND r.github_repo_id = shared_repo_snapshots.github_repo_id
        AND COALESCE(r.is_active, true) = true
    )
  );

CREATE TABLE IF NOT EXISTS public.public_stats_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  branch TEXT NOT NULL,
  production_loc BIGINT NOT NULL,
  active_contributors INTEGER NOT NULL,
  merged_prs_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS public_stats_snapshots_lookup_idx
  ON public.public_stats_snapshots (owner, repo, branch, created_at DESC);

ALTER TABLE public.public_stats_snapshots ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.contributor_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  branch TEXT NOT NULL,
  login TEXT NOT NULL,
  production_loc BIGINT NOT NULL,
  percent_share NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS contributor_snapshots_lookup_idx
  ON public.contributor_snapshots (user_id, owner, repo, branch, created_at DESC);

ALTER TABLE public.contributor_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own contributor_snapshots"
  ON public.contributor_snapshots FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own contributor_snapshots"
  ON public.contributor_snapshots FOR INSERT
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT ON public.contributor_snapshots TO authenticated;

CREATE TABLE IF NOT EXISTS public.sync_jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  branch TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed')),
  trigger TEXT NOT NULL DEFAULT 'manual'
    CHECK (trigger IN ('manual', 'schedule')),
  attempts INTEGER NOT NULL DEFAULT 0,
  lease_until TIMESTAMP WITH TIME ZONE,
  error TEXT,
  progress TEXT,
  rate_limit_remaining INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE,
  finished_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS sync_jobs_user_status_idx
  ON public.sync_jobs (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS sync_jobs_queue_idx
  ON public.sync_jobs (status, lease_until, created_at);

ALTER TABLE public.sync_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sync_jobs"
  ON public.sync_jobs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own sync_jobs"
  ON public.sync_jobs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT ON public.sync_jobs TO authenticated;

GRANT SELECT ON public.shared_repo_snapshots TO authenticated;
