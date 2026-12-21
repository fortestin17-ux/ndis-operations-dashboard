# Setup

## Local fallback mode

Serve `dist/` with any static server. With no Supabase variables the app uses sample data in the browser and accepts the demo sign-ins listed in the README.

## Supabase

1. Create a Supabase project and run `supabase/migrations/0001_schema.sql` in the SQL editor. It creates `app_state`, `members`, `profiles`, `access_requests`, `audit_log` and `client_errors`, the account functions, and row-level security.
2. Before the first admin signs up, set who becomes admin automatically:
   `alter database postgres set app.default_admins = 'owner@example.com';`
   (comma-separate several emails). Anyone on the list becomes admin when they sign up. Alternatively insert a row into `public.members` with `role = 'admin'`.
3. In Supabase Auth, turn off "Confirm email" (username sign-up uses a hidden stand-in address), add your site URL to the redirect allow-list, and enable Google if you want Google sign-in.

## Cloudflare Pages

Deploy with output directory `dist` and no build command. Set these secrets on the project:

| Variable | Purpose |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | switch from local mode to Supabase |
| `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY` | optional card checkout in the customer portal |

`/api/public-config` serves the public values to the browser.

## Roles

`admin`, `manager`, `finance`, `compliance`, `staff` and `customer`. Customers sign up themselves and reach only the customer area. Staff requests appear in Settings > Accounts for approval.

## Tests

`npm test` runs the unit tests; `npm run check` syntax-checks the main scripts.
