# Shipyard dashboard

Web dashboard for Shipyard. Sign in with GitHub, create projects, deploy them and watch the builds.

## Setup

1. `pnpm install`
2. `cp .env.example .env.local` and fill in the Supabase URL and publishable key (same project as the API). `NEXT_PUBLIC_GITHUB_APP_SLUG` is optional: the GitHub App's URL name (`github.com/apps/<slug>`), which adds an install button to the New project screen.
3. In Supabase → Authentication → URL configuration, add `http://localhost:3001/auth/callback` to the redirect URLs.
4. Start the API (`pnpm --filter @shipyard/api dev` in the backend, port 3000), then `pnpm dev` here and open http://localhost:3001.

## Screens

- **Sign in**: one button, GitHub OAuth.
- **Projects** (`/`): cards with repo, branch and whether the project deploys on push or manually; search once you have more than 3.
- **New project** (`/new`): import a repository through the GitHub App, or give a public GitHub URL.
- **Project**: "Deploy <branch>" with a menu for branch or commit, and four tabs.
  - **Overview**: latest status and the deployment list, refreshing while builds run.
  - **URLs**: production, pull request and permanent deployment URLs.
  - **Environment variables**: add, replace, delete or paste a `.env` file. Values are write-only.
  - **Settings**: build settings. Deploy again to apply.
- **Deployment**: progress, timeline, live build logs, failure explanation, cancel while it runs, and promote a ready deployment to production.
- **Status** (`/status`): API, database and build worker, with what to do when one is down.
- **Account** (`/account`): your GitHub identity, user ID and sign out.
