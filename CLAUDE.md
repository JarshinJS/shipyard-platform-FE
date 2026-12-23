# CLAUDE.md

Dashboard for Shipyard, a mini-Vercel. The backend lives in `../shipyard-platform-BE`; read its `docs/architecture.md` for the domain (deployment states, leases, aliases).

@AGENTS.md

## Stack

- Next.js (App Router, Cache Components on) + React 19 + TypeScript strict, pnpm
- Auth: Supabase GitHub OAuth in the browser (`@supabase/supabase-js`, PKCE)
- API: typed client from the backend OpenAPI spec (`openapi-typescript` + `openapi-fetch`)
- Styling: plain CSS with CSS variables, light and dark. Variables and shared classes in `src/app/globals.css`, screen-specific classes in `src/app/styles/*.css`

## Commands

- `pnpm dev` (port 3001; the API runs on 3000), `pnpm build`, `pnpm lint`, `pnpm typecheck`
- `pnpm api:generate`: regenerate `src/lib/api/schema.d.ts`. Defaults to `../shipyard-platform-BE/packages/contracts/openapi.json`; set `OPENAPI_SPEC=https://<api>/openapi.json` to use the deployed spec.

## Rules

- Call the API only through `api` in `src/lib/api/client.ts`. Never hand-write request or response types; regenerate them.
- The browser calls `/api/*`; `next.config.ts` rewrites it to `SHIPYARD_API_URL`. Do not call the API origin directly.
- Show API errors with `errorMessage()` (the backend's shared error shape).
- Never put secrets in `NEXT_PUBLIC_*`. Only the Supabase URL and publishable key belong there.
- Status labels and colors come from `src/components/status.tsx`. Deployment states: `queued, building, uploading, ready, failed, canceled`.
- Never add a dependency without asking. Conventional Commits.
- Run lint, typecheck and build before calling a task done.
