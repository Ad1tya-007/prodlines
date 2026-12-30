# ProdLines

A dashboard that shows production code ownership across your engineering team. Connect GitHub repos and see who owns the most lines currently in production—only merged code counts.

## What it does

- **Production LOC leaderboard** — Real ownership metrics based on what’s actually shipped, not vanity stats
- **Multi-repo dashboard** — Connect several repos and see an overview across your team
- **Trend tracking** — Compare snapshots over time to see how LOC and contributor counts change
- **Notifications** — Email, Discord, and Slack alerts when stats sync
- **Read-only access** — Uses GitHub OAuth; no tokens stored and no writes to your repos
- **Ownership depth** — Incremental blame cache, directory maps, bus factor, CODEOWNERS drift, identity mailmap, PR impact, and half-life
- **Shared snapshots** — One compute per repo and branch, served only after a GitHub access check
- **Scheduled sync** — `/api/cron/sync` honors auto-sync settings when `CRON_SECRET` is set

## Tech stack

- **Next.js 16** (App Router) · **React 19**
- **Supabase** — Auth (GitHub OAuth), Postgres, RLS
- **TanStack Query** · **Redux Toolkit**
- **Tailwind CSS** · **Radix UI**
- **Vercel** — Hosting & Analytics

## Getting started

1. Clone and install:

   ```bash
   npm install
   ```

2. Add environment variables (see `.env.example` if present, or create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and configure Supabase Auth for GitHub OAuth). Apply Supabase migrations, including `20261230000001_ownership_features.sql`. Set `GITHUB_TOKEN` for public stats and scheduled sync, `SUPABASE_SERVICE_ROLE_KEY` for shared cache writes, and `CRON_SECRET` for `/api/cron/sync`. Point any scheduler at `GET /api/cron/sync` with `Authorization: Bearer $CRON_SECRET`.

3. Run the dev server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).
