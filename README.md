# RationStock

> **Know before you go.** — a multi-shop SaaS Progressive Web App that tells
> Kerala ration card holders whether their ration shop (ARD) is open and which
> stock has arrived for their card type.

_Work in progress — this README is completed in Phase 12 (features, diagrams,
deployment, screenshots)._

## Tech stack

Next.js 16 (App Router, TypeScript strict) · Supabase (Postgres, Auth with
Google, RLS, Realtime, Storage) · Tailwind CSS 4 + shadcn/ui · React Hook Form +
Zod · TanStack Query · Serwist (PWA) · Web Push (VAPID) · Web Speech API +
Google Gemini (voice stock updates) · Recharts · date-fns-tz · Vitest · Vercel.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # then fill in the values
npm run dev                        # http://localhost:3000
```

## Scripts

| Script              | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the dev server                           |
| `npm run build`     | Production build                               |
| `npm run lint`      | ESLint                                         |
| `npm run typecheck` | Generate route types, then `tsc --noEmit`      |
| `npm test`          | Vitest unit tests (`tests/`)                   |
| `npm run format`    | Prettier (with Tailwind class sorting)         |
| `npm run db:types`  | Generate `src/types/database.ts` from Supabase |

## Folder structure

```
supabase/            migrations (numbered SQL), config, super-admin seed
public/icons/        PWA icons
src/
  app/               routes (App Router)
    (public)/        landing, /login, /offline
    (user)/          card-holder app: home, shops/select, notifications, profile
    onboarding/      first-login role choice + customer form
    register-shop/   shop registration + status
    dashboard/       shop owner (shop_admin)
    admin/           super admin
    auth/callback/   Google OAuth code exchange
    api/             route handlers: voice/parse, push/*, cron/daily
  components/        ui/ (shadcn), shared/, stock/, voice/
  lib/               supabase/, validations/ (Zod), voice/, push/, i18n/, utils/
                     env.ts (public env) · env.server.ts (secrets, server-only)
  actions/           server actions by feature
  hooks/             React hooks
  types/             generated database types
  proxy.ts           session refresh + route protection (Next 16 name for middleware)
tests/               Vitest unit tests
```
