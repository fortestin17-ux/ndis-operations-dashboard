# NDIS Operations Dashboard

An operations dashboard for NDIS service providers: participants, scheduling, claims, compliance, incidents and reporting, plus a public booking page and customer portal.

## Features

- **Participants**: records, plan budgets and spend, risk and status, case notes, feedback and service agreements.
- **Schedule**: shifts by participant and worker; worker records and screening checks with expiry tracking.
- **Claims**: claim list, batch submit to the NDIA, BPR CSV export.
- **Compliance**: incidents, corrective actions, worker checks, agreements and audit log.
- **Reports and usage**: service usage against limits, KPI and summary reports, PDF/print export.
- **Role-based access**: admin, manager, finance, compliance, staff and customer roles with a permission matrix.
- **Public site and customer portal**: landing page, service booking form, customer sign-up, checkout (Stripe) and a customer dashboard and profile.
- **Accounts**: username/email or Google sign-in, customer self-registration, staff requests approved by an admin.
- Brand settings, sidebar order and language, notification sounds, global search, and a multi-language interface (11 languages including right-to-left).
- **Runs without a database**: with no Supabase configuration it starts in local fallback mode with sample data stored in the browser.

## Stack

| Layer | Technology |
|---|---|
| Front end | Static SPA: HTML, CSS and vanilla JavaScript in `dist/` (no build step) |
| Backend | Supabase (Postgres, Auth, Row Level Security) when configured |
| API | Cloudflare Pages Functions (`functions/api/`): public config and Stripe payment intents |
| Tests | Node's built-in test runner |

## Quick start (no database)

```bash
npm run serve          # serves dist/ ; or any static server
```

Open the site, choose Client Login, and sign in with a demo account:

| User | Password | Role |
|---|---|---|
| `admin` | `admin1234` | admin |
| `manager`, `finance`, `compliance`, `staff` | `demo1234` | matching role |

Demo accounts work only in local fallback mode, and data stays in the browser.

## Connect Supabase

Apply `supabase/migrations/0001_schema.sql`, then set `SUPABASE_URL` and `SUPABASE_ANON_KEY` on the host. See [docs/SETUP.md](docs/SETUP.md).

## Layout

```
dist/                 the site (index.html, app.js, supabaseClient.js, styles, language packs, vendor/skills)
functions/api/        Cloudflare Pages Functions
supabase/migrations/  database schema
tests/                unit tests (npm test)
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run serve` | Serve `dist/` locally |
| `npm run check` | Syntax check of the main scripts |
| `npm test` | Run the unit tests |
