-- Optional production branch override. Null means use default_branch.
ALTER TABLE public.repositories
  ADD COLUMN IF NOT EXISTS production_branch TEXT;
