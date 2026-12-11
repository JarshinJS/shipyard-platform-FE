# Shipyard dashboard

Web dashboard for Shipyard. Sign in with GitHub, create projects, queue deployments and watch their status.

## Setup

1. `pnpm install`
2. `cp .env.example .env.local` and fill in the Supabase URL and publishable key (same project as the API).
3. In Supabase → Authentication → URL configuration, add `http://localhost:3001/auth/callback` to the redirect URLs.
4. Start the API (`pnpm --filter @shipyard/api dev` in the backend, port 3000), then `pnpm dev` here and open http://localhost:3001.

## Screens

- **Sign in**: one button, GitHub OAuth.
- **Projects**: cards with repo and branch, search (once you have more than 3), New project dialog that fills the name in from the repo URL and keeps build settings tucked away.
- **Project**: one-click "Deploy <branch>" with a ▾ menu for branch or commit, latest status at a glance, deployment list that refreshes on its own while builds run.
- **Deployment**: queued → building → uploading → ready progress, timeline with durations, a clear failure explanation (build vs infra), refreshes every 2 s until done.

Live logs arrive with backend Phase 4.
