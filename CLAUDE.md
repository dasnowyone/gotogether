# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**GoTogether** — a group travel planning app ("Plan trips together, without the chaos"). Next.js 14 App Router + TypeScript, backed by Supabase (auth + Postgres), Firebase Cloud Messaging (push notifications), and Resend (transactional email).

Note: `replit.md` is stale — it describes the project as "blank Next.js scaffolding" and predates the actual app. Trust the code over `replit.md`.

## Commands

```bash
npm run dev      # Dev server on port 5000 (next dev -p 5000)
npm run build    # Production build
npm run start    # Production server on port 5000
npm run lint     # next lint
```

No test runner is configured. Port 5000 is fixed (Replit maps it to external port 80; `next.config.js` allowlists `*.replit.dev` dev origins).

## Architecture

### Auth & data flow
- Client components import the **anon-key** Supabase client from `lib/supabase.ts` and call `supabase.auth.*` directly (see `app/(auth)/login` and `signup`). Signup creates the auth user, then inserts a matching row into `profiles`.
- `profiles.id` is the Supabase `auth.users` id (1:1). All other tables FK to `profiles`.
- **Row Level Security is enabled on every table** (`supabase/schema.sql`). Most policies gate access through `trip_members` — a user can read/write a trip's data only if they have a `trip_members` row for that `trip_id`. When adding tables or queries, assume RLS will block anything not covered by a policy.

### Server API routes (`app/api/*/route.ts`)
These run server-side and use a **service-role** Supabase client to bypass RLS for privileged operations:
- `invite` — POST, sends an invite email via Resend (HTML is inline in the route).
- `join` — GET `?token=`, looks up an `invites` row by token and redirects to `/join?token=...&trip=...`.
- `notifications` — POST persists a `notifications` row and fires an FCM push to the user's `push_token`. GET is the **cron entrypoint** (see below).
- `reminders` — POST builds morning/evening reminder content from `itinerary_items` and fans out to `/api/notifications`.

### Cron / scheduled reminders
`GET /api/notifications` is the daily cron job. It requires `Authorization: Bearer ${CRON_SECRET}` and self-gates on UTC hour (12 = 7am ET morning, 0 = 8pm ET evening), reading `reminder_settings` to decide who to notify. Note `/api/reminders` is a second, overlapping reminder path — be aware both exist when changing notification behavior.

### Trip domain model (`supabase/schema.sql`)
`trips` → `trip_members` (membership, role, expense balances) → `itinerary_items` (sectioned: `arrival`/`day`/`departure`), `expenses` (with `splits`), `votes` + `vote_responses`, `invites` (token-based), `notifications`, `reminder_settings`. Read this file before touching any data-access code.

## Phone app (`mobile/`)

The product is moving to a real iPhone and Android app in `mobile/`, built with Expo (React Native) with its own `package.json`. It talks to Supabase directly, so row-level security decides what it can do. The web app stays until the phone app replaces it. The money, date, currency and recap logic is copied from `lib/` to `mobile/lib/`, so make fixes in both. See `mobile/README.md`.

## Conventions & gotchas

- **Path alias:** `@/*` maps to the repo root (`@/lib/supabase`, etc.).
- **Styling is all inline `style={}` objects** — no CSS framework, no global stylesheet. Brand color is `#1a9e7a`. Match the surrounding inline-style pattern rather than introducing CSS files.
- **Env var inconsistency to watch:** `app/api/join` reads `SUPABASE_SERVICE_KEY` while `app/api/notifications` and `app/api/reminders` read `SUPABASE_SERVICE_ROLE_KEY`. They are intended to be the same secret under two names — keep both set, or unify them if you touch these routes.
- `lib/supabase.ts` falls back to placeholder URL/key (with a warning) when env vars are missing, so the app boots without a configured Supabase — auth will silently fail in that state.
- Env vars live in `.env.local` (see that file for the full list). The non-obvious ones: both `SUPABASE_SERVICE_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (same secret, two names — see above), `CRON_SECRET` (gates the cron route), and the Firebase push trio `FIREBASE_VAPID_KEY` / `FIREBASE_SERVER_KEY` / `NEXT_PUBLIC_APP_URL` (used by the notification fan-out).
- The invite email's `from` address (`invites@yourdomain.com` in `app/api/invite`) is a placeholder and must be a Resend-verified domain to actually send.
- **FCM service worker:** browser push via Firebase Cloud Messaging needs a `public/firebase-messaging-sw.js` service worker to receive messages, but `public/` is currently empty. Anyone wiring up push delivery will need to add it (plus client-side `requestNotificationPermission()` from `lib/firebase.ts` to capture each user's `push_token`).

## Current state (partially scaffolded)

Several UI surfaces are **empty stubs returning `<div />`** — the backend/schema is further along than the frontend:
- `app/(app)/trips/page.tsx`, `app/(app)/trips/[id]/page.tsx`, `components/GoTogether.jsx`

Also, `app/api/join` redirects to `/join`, but **no `/join` page route exists yet**. Auth pages redirect to `/trips` after login/signup. When asked to "build the trips screen" or similar, expect to be filling in these stubs.
