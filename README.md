# RationStock

> **Know before you go.** A multi-shop Progressive Web App that tells Kerala
> ration card holders whether their ration shop (Authorised Ration Depot, ARD)
> is open, and which stock has arrived **for their card type**.

**Live app:** <https://rationstock.vercel.app>

Final-year BCA project · Next.js 16 · Supabase · installable PWA · Malayalam + English

---

## Contents

1. [The problem](#the-problem)
2. [The solution](#the-solution)
3. [Features](#features)
4. [Screenshots](#screenshots)
5. [Architecture](#architecture)
6. [Database](#database)
7. [Security](#security)
8. [Tech stack and why](#tech-stack-and-why)
9. [Project structure](#project-structure)
10. [Getting started](#getting-started)
11. [Testing](#testing)
12. [Deployment](#deployment)
13. [Future scope](#future-scope)

---

## The problem

In Kerala, ration card holders don't know whether stock (rice, wheat, sugar,
kerosene and so on) has arrived at their ration shop, or whether the shop is
open today. They phone the shop again and again, or walk there and find it
closed or out of stock. This hits elderly people and daily-wage workers the
hardest, because one wasted trip can cost them half a day.

## The solution

RationStock connects the three people involved:

- **Shop owners** register their shop, then update stock by typing, by
  **voice** (Malayalam or English) or by **taking a photo of the stock board**.
- **Card holders** log in with Google, pick their shop, and see at once
  whether it is open and what is available for their card type. They get a
  **push notification** when stock arrives or the shop will be closed.
- A **Super Admin** verifies and approves shops, manages the item list and
  the official entitlements, and handles reports, reviews and appeals.

Kerala ration card types used in the app:

| Code   | Name                           | Card colour  |
| ------ | ------------------------------ | ------------ |
| `AAY`  | Antyodaya Anna Yojana          | Yellow       |
| `PHH`  | Priority Household (BPL)       | Pink         |
| `NPS`  | Non-Priority Subsidy (APL)     | Blue         |
| `NPNS` | Non-Priority Non-Subsidy (APL) | White / grey |

---

## Features

### Card holder (`user`)

- Google login, then a short onboarding (card type, district, place, location).
- Choose a shop: **nearby shops sorted by distance** (Haversine formula in
  SQL) or shops in a district.
- **Home:** open/closed status in India time (opening hours, lunch break,
  weekly off, holidays and special working days), live stock for _my card
  type_, announcements, banners and the shop's monthly entitlements.
- **Live updates:** when the owner saves stock, the customer's screen changes
  without a refresh (Supabase Realtime), and the changed row flashes.
- **Push notifications:** stock arrival, announcements and "shop closed
  tomorrow", plus an unread badge.
- Report wrong stock information, send a complaint to the shop, and rate the
  shop (one editable review per customer).
- Help page with the shop's and the officials' phone numbers.

### Shop owner (`shop_admin`)

- Register a shop with a photo, and pin its location on an OpenStreetMap map
  (Leaflet). Super Admin approval is required; a rejected shop can be
  corrected and sent again.
- **Stock update** for every item × card type: quantity, unit, status
  (available / low / out of stock / expected) and expected date.
- **Voice update:** speak "അരി 50 കിലോ വന്നു" or "rice 50 kg arrived". An own
  rule-based parser runs first; Google Gemini is used only as a fallback, with
  a daily limit per shop. The owner always confirms before anything is saved.
- **Board photo scan:** photograph the shop's stock board, and Gemini reads it
  into a preview that the owner ticks and confirms.
- Announcements (optionally sent as push), banners, holidays, special working
  days, card-wise entitlements and help contacts.
- Dashboard with stats and charts (12 weeks), customer reports, complaints
  and reviews. Customers' phone numbers and emails are never shown.
- A suspended shop sees the reason and can send an appeal.

### Super Admin (`super_admin`)

- Approve, reject (with reason), suspend (with reason) and reactivate shops.
- Manage the item list and the official card-wise entitlements.
- Close stock reports, hide reviews, answer appeals.
- Overview with charts: new accounts per week, approved shops per district,
  and the success rate of stock reports.

### For everyone

- **Installable PWA** (works like an app on low-end Android phones), with an
  offline page and the last-seen stock available offline.
- **Malayalam and English**: the customer and owner screens are translated;
  the choice is saved in a cookie and in the profile.
- A daily **cron job at 7 PM India time** reminds owners with stale stock and
  tells customers whose shop is closed tomorrow.
- Light, mobile-first design with motion that turns off under "reduce motion".

---

## Screenshots

> Placeholders. Add the images to `docs/screenshots/` with these names.

| Customer home                                        | Shop owner dashboard                                     | Super Admin                                   |
| ---------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------- |
| ![Customer home](docs/screenshots/customer-home.png) | ![Owner dashboard](docs/screenshots/owner-dashboard.png) | ![Admin](docs/screenshots/admin-overview.png) |

| Voice update                                      | Board photo scan                                     | Installed PWA (phone)                  |
| ------------------------------------------------- | ---------------------------------------------------- | -------------------------------------- |
| ![Voice update](docs/screenshots/owner-voice.png) | ![Board scan](docs/screenshots/owner-board-scan.png) | ![PWA](docs/screenshots/pwa-phone.png) |

---

## Architecture

Frontend and backend live in **one Next.js project**. Pages are rendered on
the server (React Server Components); changes go through **Server Actions**
and a few **Route Handlers**. Supabase provides the database, login, live
updates and file storage.

```mermaid
flowchart LR
  subgraph Phone["Phone / browser (PWA)"]
    UI["React UI<br/>(client components)"]
    SW["Service worker<br/>(Serwist: offline + push)"]
  end

  subgraph Vercel["Vercel"]
    Proxy["proxy.ts<br/>session refresh + route guard"]
    RSC["Server Components<br/>(pages)"]
    SA["Server Actions<br/>(forms: role check + Zod)"]
    API["Route Handlers<br/>/api/voice/parse · /api/board/scan<br/>/api/push/* · /api/geocode/reverse"]
    Cron["Vercel Cron 13:30 UTC<br/>→ /api/cron/daily"]
  end

  subgraph Supabase["Supabase"]
    Auth["Auth<br/>(Google OAuth)"]
    DB[("PostgreSQL<br/>+ Row Level Security")]
    RT["Realtime<br/>(stock changes)"]
    ST["Storage<br/>(shop photos, banners)"]
  end

  Google["Google OAuth"]
  Gemini["Google Gemini<br/>(voice + photo fallback)"]
  Push["Browser push services<br/>(Web Push / VAPID)"]
  OSM["OpenStreetMap<br/>(map tiles, place names)"]

  UI --> Proxy --> RSC --> DB
  UI --> SA --> DB
  UI --> API
  API --> Gemini
  API --> DB
  Cron --> DB
  Cron --> Push
  SA --> Push
  Push --> SW
  UI <--> RT
  RT --- DB
  UI --> ST
  Auth --- Google
  Proxy --> Auth
  UI --> OSM
```

### One feature end to end: stock update → live screen → push

```mermaid
sequenceDiagram
  actor Owner as Shop owner
  participant App as Next.js (Vercel)
  participant DB as Supabase Postgres
  participant RT as Supabase Realtime
  participant Push as Web Push
  actor Cust as Card holder

  Owner->>App: Save stock (Server Action)
  App->>App: requireMyApprovedShop() + Zod validation
  App->>DB: upsert stock rows (RLS: own shop only)
  DB->>DB: trigger writes stock_history
  DB-->>RT: change event
  RT-->>Cust: new values appear, row flashes
  Owner->>App: "Notify stock arrival"
  App->>Push: send to customers of this shop
  Push-->>Cust: notification on the phone
```

### Voice update

```mermaid
flowchart LR
  Mic["Owner speaks<br/>(Web Speech API, ml-IN / en-IN)"] --> Text["Text"]
  Text --> Rules{"Own rule-based<br/>parser understood it?"}
  Rules -- yes --> Preview["Preview of changes"]
  Rules -- no --> AI["Gemini fallback<br/>(max 500 chars, daily limit,<br/>output checked with Zod)"]
  AI --> Preview
  Preview --> Confirm["Owner confirms"] --> Save["Save + voice_logs"]
```

---

## Database

PostgreSQL on Supabase. Everything is created by the numbered SQL files in
[`supabase/migrations/`](supabase/migrations). Each table is explained in
[`supabase/README.md`](supabase/README.md).

```mermaid
erDiagram
  profiles ||--o| shops : "owns (owner_id)"
  shops ||--o{ profiles : "selected by (selected_shop_id)"
  shops ||--o{ stock : has
  items ||--o{ stock : "is stocked as"
  stock ||--o{ stock_reports : "reported in"
  shops ||--o{ stock_history : logs
  items ||--o{ stock_history : logs
  items ||--o{ entitlements : "official quota"
  items ||--o{ shop_entitlements : "shop quota"
  shops ||--o{ shop_entitlements : sets
  shops ||--o{ announcements : posts
  shops ||--o{ banners : shows
  shops ||--o{ shop_holidays : "closed / extra days"
  shops ||--o{ reviews : receives
  profiles ||--o{ reviews : writes
  shops ||--o{ shop_complaints : receives
  profiles ||--o{ shop_complaints : sends
  profiles ||--o{ stock_reports : sends
  shops ||--o{ shop_appeals : "appeals (when suspended)"
  shops ||--o{ voice_logs : "voice / AI log"
  profiles ||--o{ push_subscriptions : "devices"

  profiles {
    uuid id PK "= auth.users.id"
    user_role role "user | shop_admin | super_admin"
    card_type card_type "AAY | PHH | NPS | NPNS"
    text district
    float lat
    float lng
    uuid selected_shop_id FK
    text preferred_language "ml | en"
  }
  shops {
    uuid id PK
    uuid owner_id FK
    text ard_number
    text shop_name
    shop_status status "pending | approved | rejected | suspended"
    time opening_time
    time closing_time
    text weekly_off
    float lat
    float lng
  }
  items {
    uuid id PK
    text name_en
    text name_ml
    text default_unit
    text[] keywords "for the voice parser"
    bool is_active
  }
  stock {
    uuid id PK
    uuid shop_id FK
    uuid item_id FK
    card_type card_type
    numeric quantity
    stock_status status "available | low | out_of_stock | expected"
    date expected_date
    text source "manual | voice | photo"
  }
  stock_history {
    uuid id PK
    uuid shop_id FK
    uuid item_id FK
    numeric old_quantity
    numeric new_quantity
    timestamptz changed_at
  }
  stock_reports {
    uuid id PK
    uuid stock_id FK
    uuid user_id FK
    text reason
    text status
  }
  entitlements {
    uuid id PK
    uuid item_id FK
    card_type card_type
    text quantity_text
    text price_text
  }
  shop_entitlements {
    uuid id PK
    uuid shop_id FK
    uuid item_id FK
    card_type card_type
    text quantity_text
  }
  announcements {
    uuid id PK
    uuid shop_id FK
    text title
    text body
    card_type[] target_card_types
    bool send_push
  }
  banners {
    uuid id PK
    uuid shop_id FK
    text image_url
    bool is_active
  }
  shop_holidays {
    uuid id PK
    uuid shop_id FK
    date date
    text kind "holiday | working"
  }
  reviews {
    uuid id PK
    uuid shop_id FK
    uuid user_id FK
    int rating "1-5"
    bool is_hidden
  }
  shop_complaints {
    uuid id PK
    uuid shop_id FK
    uuid user_id FK
    text message
  }
  shop_appeals {
    uuid id PK
    uuid shop_id FK
    text message
    text status
  }
  voice_logs {
    uuid id PK
    uuid shop_id FK
    text transcript
    text parser "rules | ai"
    bool confirmed
  }
  push_subscriptions {
    uuid id PK
    uuid user_id FK
    text endpoint
  }
```

Other database pieces:

- **Enums:** `user_role`, `card_type`, `shop_status`, `stock_status`.
- **Functions (`security definer`):** role helpers used by RLS, distance
  (Haversine) for nearby shops, approve shop (promotes the owner and creates
  a stock row for every item × card type), suspend shop, report and chart
  counts, push audiences for the cron job.
- **Triggers:** create a profile on first login, write `stock_history` on
  every stock change, block users from changing their own role.
- **Realtime:** the `stock` table is published, so customers see changes live.
- **Storage buckets:** `shop-photos` and `banners`, images only, max 2 MB,
  and each shop can write only inside its own folder.

---

## Security

Security works like a house with **two locks**: the gate (checks in the
Next.js server) and the door (rules inside the database). Even if one is
bypassed, the other still stops the attacker.

1. **Row Level Security (RLS) is on for every table.** The database itself
   decides who can read or change each row. For example, an owner can only
   change stock of _their own_ shop, and a customer can only read their own
   reports and devices.
2. **Every Server Action and Route Handler checks the session and role
   again** (`requireUser`, `requireRole`, `requireMyApprovedShop`) and
   validates input with **Zod**. The shop id always comes from the server,
   never from the browser.
3. **Secrets stay on the server.** The service-role key is used only in files
   marked `server-only`; only `NEXT_PUBLIC_*` values reach the browser.
4. **Uploads:** images only, max 2 MB, and only inside the shop's own folder
   (checked in the app and in Storage policies).
5. **AI routes:** approved shop owners only, a daily limit per shop, max 500
   characters of text, and the AI's answer is validated with Zod before use.
6. **Cron route:** protected by `CRON_SECRET`, compared in constant time.
7. **Privacy:** shop owners never see customers' phone numbers or emails.

These rules are tested on the real database. See [Testing](#testing).

---

## Tech stack and why

| Layer           | Technology                                                    | Why this choice                                                                                                            |
| --------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Framework       | **Next.js 16** (App Router) + **TypeScript**                  | Frontend and backend in one project; server rendering makes pages fast on cheap phones; strict types catch mistakes early. |
| Database        | **Supabase PostgreSQL**                                       | A real relational database (SQL, foreign keys, triggers) with a free tier.                                                 |
| Login           | **Supabase Auth + Google OAuth**                              | Everyone already has a Google account; no passwords to store.                                                              |
| Authorization   | **Row Level Security** + `proxy.ts`                           | Rules live in the database, so no bug in the UI can leak another shop's data.                                              |
| Live updates    | **Supabase Realtime**                                         | Customers see new stock without refreshing.                                                                                |
| Files           | **Supabase Storage**                                          | Shop photos and banners, with per-folder security rules.                                                                   |
| UI              | **Tailwind CSS 4** + **shadcn/ui** + lucide                   | Fast to build a consistent, accessible, mobile-first design.                                                               |
| Forms           | **React Hook Form + Zod**                                     | The same Zod schema checks the form in the browser and again on the server.                                                |
| Client data     | **TanStack Query** (only where needed)                        | Refetching on the client where Server Components are not enough.                                                           |
| PWA             | **Serwist**                                                   | Installable app, offline page, caching and the push service worker.                                                        |
| Notifications   | **Web Push (VAPID)** with `web-push`                          | Free push notifications without a native app.                                                                              |
| Voice → text    | **Web Speech API** (`ml-IN`, `en-IN`)                         | Built into the browser, free, supports Malayalam.                                                                          |
| Text → stock    | **Own rule-based parser**, then **Gemini**                    | The rules are free and instant; the AI is a low-cost fallback for harder sentences and board photos.                       |
| Maps / location | Geolocation API + SQL Haversine + **Leaflet / OpenStreetMap** | Free, no API key.                                                                                                          |
| Charts          | **Recharts**                                                  | Simple React charts for the dashboards.                                                                                    |
| Dates           | **date-fns + date-fns-tz**                                    | Everything shown in India time (Asia/Kolkata).                                                                             |
| Tests           | **Vitest** + SQL RLS tests                                    | Fast unit tests for logic; SQL tests prove the database rules.                                                             |
| Hosting         | **Vercel** + **Supabase cloud**                               | Free hosting, automatic deploys from GitHub, built-in cron.                                                                |

---

## Project structure

```
supabase/
  migrations/        numbered SQL files (enums, tables, functions, RLS, triggers, seed items, storage, realtime, ...)
  tests/             RLS security tests (run on the database, always rolled back)
  seed_super_admin.sql   makes one Google account the Super Admin
  README.md          every table explained
public/              PWA icons, generated service worker (sw.js)
src/
  app/               routes (App Router)
    (public)/        landing, /login, /offline
    (user)/          card holder: home, help, notifications, profile, shops/select
    onboarding/      first-login role choice + customer form
    register-shop/   shop registration + status
    dashboard/       shop owner: stock, voice, board scan, card stock, announcements, banners, holidays, ...
    admin/           Super Admin: approvals, shops, items, reports, reviews, appeals, users
    auth/callback/   Google OAuth code exchange
    api/             route handlers: voice/parse, board/scan, push/*, geocode/reverse, cron/daily
    sw.ts            service worker source
  actions/           Server Actions, one file per feature
  components/        ui/ (shadcn), shared/, customer/, dashboard/, admin/, stock/, voice/, ...
  lib/               supabase/, auth/, data/, validations/ (Zod), voice/, board/, push/, i18n/, utils/
                     env.ts (public env) · env.server.ts (secrets, server-only)
  hooks/             React hooks
  types/             generated database types
  proxy.ts           session refresh + route protection (Next.js 16 name for middleware)
tests/               Vitest unit tests
vercel.json          daily cron job
```

---

## Getting started

### Prerequisites

- Node.js 20 or newer
- A Supabase project (free)
- A Google Cloud OAuth client (for Google login)
- A Google AI Studio API key (for the Gemini fallback)

### 1. Install

```bash
npm install
cp .env.local.example .env.local
```

### 2. Environment variables

Fill in `.env.local`. Values starting with `NEXT_PUBLIC_` are visible in the
browser; all others are server-only. Never commit real keys.

| Variable                                                  | Required | What it is                                                       |
| --------------------------------------------------------- | -------- | ---------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                                | yes      | Supabase project URL                                             |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                           | yes      | Supabase anon / publishable key                                  |
| `SUPABASE_SERVICE_ROLE_KEY`                               | yes      | Supabase service-role key (server only: push and cron)           |
| `NEXT_PUBLIC_SITE_URL`                                    | yes      | `http://localhost:3000` locally, the live URL in production      |
| `GEMINI_API_KEY`                                          | yes      | Google AI Studio key                                             |
| `GEMINI_MODEL`                                            | yes      | Gemini Flash model name for voice text                           |
| `GEMINI_VISION_MODEL`                                     | no       | Model for the board photo scan (has a default)                   |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`                            | yes      | Web Push public key (`npx web-push generate-vapid-keys`)         |
| `VAPID_PRIVATE_KEY`                                       | yes      | Web Push private key                                             |
| `VAPID_SUBJECT`                                           | yes      | `mailto:` address or `https://` URL for push services            |
| `CRON_SECRET`                                             | yes      | At least 16 random characters; Vercel sends it to the cron route |
| `AI_DAILY_LIMIT_PER_SHOP`                                 | no       | AI calls per shop per day (default 20)                           |
| `NEXT_PUBLIC_SUPPORT_PHONE` / `NEXT_PUBLIC_SUPPORT_EMAIL` | no       | Super Admin contact shown to suspended / rejected owners         |
| `NEXT_PUBLIC_ENABLE_SW_IN_DEV`                            | no       | `true` to test the service worker and push in `npm run dev`      |

### 3. Database

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push          # runs every file in supabase/migrations
npm run db:types              # regenerates src/types/database.ts
```

### 4. Google login

1. In Google Cloud Console, create an OAuth client (Web). Authorized redirect
   URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
2. In Supabase → Authentication → Providers, enable Google with that client
   id and secret.
3. In Supabase → Authentication → URL Configuration, set the Site URL and add
   `http://localhost:3000/auth/callback` (and the production
   `/auth/callback` URL) to Redirect URLs.

### 5. Run

```bash
npm run dev                   # http://localhost:3000
```

### 6. Make yourself Super Admin

Log in once with your Google account, then run
[`supabase/seed_super_admin.sql`](supabase/seed_super_admin.sql) in the
Supabase SQL Editor with your email filled in. Reload, and you land on `/admin`.

### Scripts

| Script              | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the dev server                           |
| `npm run build`     | Production build + service worker              |
| `npm start`         | Run the production build                       |
| `npm run lint`      | ESLint                                         |
| `npm run typecheck` | Generate route types, then `tsc --noEmit`      |
| `npm test`          | Vitest unit tests (`tests/`)                   |
| `npm run format`    | Prettier (with Tailwind class sorting)         |
| `npm run db:types`  | Generate `src/types/database.ts` from Supabase |

---

## Testing

**Unit tests (Vitest):** 26 files, 366 tests, covering the voice parser, the AI
answer checks, open/closed status, stock and form validation, push helpers,
offline behaviour, translations, reports and environment checks.

```bash
npm test
```

**Database security tests (SQL):** they create fake users and shops, log in as
each of them, try to read or change other people's data, and then **roll
everything back**, so no test data is left behind.

| File                                  | Checks | What it proves                                                                                        |
| ------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------- |
| `supabase/tests/rls_smoke_test.sql`   | 31     | Core rules: roles, shop approval, stock ownership, reviews, reports                                   |
| `supabase/tests/rls_phase12_test.sql` | 24     | Attacks between two owners and two customers, Storage folders, admin-only functions, anonymous access |

```bash
npx supabase db query --remote -f supabase/tests/rls_smoke_test.sql
npx supabase db query --remote -f supabase/tests/rls_phase12_test.sql
```

Each script ends with a report of passed checks (shown as an error message,
which is what triggers the rollback).

**Manual testing:** every feature was tested by hand for all three roles on a
phone (installed PWA) and on a laptop.

---

## Deployment

The app runs on **Vercel**, with the database on **Supabase cloud**.

1. Import the GitHub repository in Vercel. Every push to `main` deploys
   automatically.
2. Add all environment variables from the table above in Vercel → Settings →
   Environment Variables, with `NEXT_PUBLIC_SITE_URL` set to the live URL.
3. In Supabase → URL Configuration, set the Site URL to the live URL and add
   `<live URL>/auth/callback` to Redirect URLs.
4. In Google Cloud, publish the OAuth consent screen ("In production"), so
   that any Google account can log in.
5. `vercel.json` registers the daily cron job: `30 13 * * *` UTC, which is
   **7:00 PM India time**. Vercel calls `/api/cron/daily` with
   `Authorization: Bearer <CRON_SECRET>`.

---

## Future scope

- **AI stock-arrival prediction** from `stock_history`, for example a moving
  average of the days between deliveries: "Rice usually arrives around the 5th".
- WhatsApp / SMS alerts for people without smartphones.
- Staff accounts (several staff members per shop).
- A queue / crowd indicator ("busy now").
- Malayalam voice read-out of stock for elderly customers.
- Integration with official public distribution data, if an API becomes
  available.

---

_RationStock is an independent student project. It is not an official
Government of Kerala service._
