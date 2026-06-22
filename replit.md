# GoTogether — Next.js 14 App

Group travel planning app built with Next.js 14, Supabase, Firebase, and Resend.

## Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Runtime**: Node.js 20
- **Auth & DB**: Supabase
- **Push notifications**: Firebase Cloud Messaging
- **Email**: Resend

## Structure

```
app/
  (auth)/login/page.tsx
  (auth)/signup/page.tsx
  (app)/trips/page.tsx
  (app)/trips/[id]/page.tsx
  api/invite/route.ts
  api/join/route.ts
  api/notifications/route.ts
  api/reminders/route.ts
  layout.tsx
  page.tsx                  ← redirects to /login
components/
  GoTogether.jsx            ← main UI component
lib/
  supabase.ts
  firebase.ts
  resend.ts
supabase/
  schema.sql
```

## Running

```bash
npm run dev    # Development server on port 5000
npm run build  # Production build
npm run start  # Production server on port 5000
```

## User preferences

- **Surgical edits only** — never rewrite a whole file without explicit approval first
- **Section comment headers** — organize code with labels like `// ── STYLES ──`, `// ── DATA ──`, `// ── COMPONENTS ──`, `// ── SCREENS ──`
- **Honest assessments** — no validation, direct feedback only
