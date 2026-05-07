# Mboaflix

A Netflix-style streaming platform exclusively for Cameroonian movies, with AI-powered recommendations, Clerk authentication, and a cinematic dark UI.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/mboaflix run dev` — run the frontend (port varies via $PORT)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run typecheck:libs` — build composite libs (run before typechecking artifacts)
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts exec tsx ./src/seed-movies.ts` — seed the database with sample Cameroonian movies
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite + Tailwind CSS v4 + shadcn/ui + framer-motion + wouter
- API: Express 5
- Auth: Clerk (via Replit-managed tenant)
- DB: PostgreSQL + Drizzle ORM
- AI: OpenAI via Replit AI Integration (gpt-5-mini)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API endpoints
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas for server-side validation
- `lib/db/src/schema/` — Drizzle ORM table definitions (movies, watchlist, conversations, messages)
- `artifacts/api-server/src/` — Express 5 backend (routes, middlewares, lib)
- `artifacts/mboaflix/src/` — React frontend (pages, components, hooks)
- `scripts/src/seed-movies.ts` — DB seeder with 15 sample Cameroonian movies

## Architecture decisions

- Contract-first API: OpenAPI spec drives both frontend hooks (Orval) and server-side Zod validation
- Clerk auth proxy through `/api/__clerk` enables custom domain auth without CNAME
- AI recommendations use a system prompt that constrains OpenAI to only recommend movies from the DB catalog
- All routes are base-path aware (deployed at `/` currently; BASE_PATH env var controls prefix)
- Tailwind v4 with `optimize: false` to avoid lightningcss conflicts with Clerk CSS layers

## Product

- Landing page with hero, stats, featured film grid, genre browser, AI showcase, CTA
- Browse page with hero banner, horizontal movie rows by genre, search, genre filter
- Movie detail page with full metadata, watchlist toggle, play button
- Watchlist page for saved movies per user
- AI Recommendations page: describe your mood, get 3-5 AI-curated Cameroonian films with reasons
- Clerk-powered sign-in/sign-up with cinematic dark branding matching the app

## User preferences

- Cinematic, dark aesthetic — near-black background, warm orange primary (#E07000-ish)
- Cultural pride for Cameroon — never generic, always specific
- No emojis in the UI

## Gotchas

- Run `pnpm run typecheck:libs` before typechecking leaf packages — lib declarations must be built first
- `lib/api-zod/src/index.ts` must only export `./generated/api` — codegen overwrites it and re-adds `./generated/types`; remove the types re-export after every codegen run
- Tailwind v4 does not support `@apply dark` in `@layer base` — use `:root { ... }` instead of `:root, .dark { ... }`
- Routes returning 404 after API changes: the server bundles via esbuild at startup, so restart the workflow to pick up code changes
- Movie routes: `/movies/featured`, `/movies/genres`, `/movies/stats` must be registered BEFORE `/movies/:id` to avoid Express matching them as IDs

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See the `clerk-auth` skill for auth configuration (done via Replit Auth pane, not Clerk dashboard)
