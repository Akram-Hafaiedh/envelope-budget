# Envelope Budget (v0)

A personal budget app based on the envelope method, in TND.

## Run

```bash
npm install
npx expo start          # scan the QR code with Expo Go
npx expo start --tunnel # if your Wi-Fi blocks the connection
```

## Supabase (optional until sync is built)

Without keys the app runs on sample data. To sign in:

1. Create a project at supabase.com. In **SQL Editor**, paste `supabase/schema.sql` and run it once.
   (If you created your tables before 2026-12-13, run `supabase/migrations/2026-12-13-envelope-primary-key.sql` instead.)
2. Copy `.env.example` to `.env` and fill in **Project URL** and the **anon / publishable key**
   (Project Settings > API). Never put the `service_role` key in the app.
3. Restart with a cleared cache so Expo picks up the variables: `npx expo start -c`

The first time you sign in, your account is given starter envelopes; change them with Edit on each envelope, Add envelope, and Edit income. Expenses you add are saved to your Supabase project;
changes made on another device appear by themselves a moment later (pull down to reload by hand).
Live updates need the tables in the Realtime publication: `schema.sql` does it for a new project; on an existing one run
`supabase/migrations/2026-12-14-realtime.sql` once in the SQL editor.

The profile (display name and light/dark choice, kept on the account) needs the `profiles` table: `schema.sql` creates it for a new
project; on an existing one run `supabase/migrations/2026-12-16-profiles.sql` once in the SQL editor.

Archiving an envelope (step V4) needs one more column: on an existing project run `supabase/migrations/2026-12-16-envelope-archive.sql` once.

If you turned on "Confirm email" in Supabase (Authentication > Providers > Email), new accounts must click the link in
their email before signing in.

## Test the core logic

```bash
npx jest
```

## Structure

- `src/app/`    screens (Expo Router)
- `src/core/`   pure TypeScript logic, no React
- `src/hooks/`, `src/lib/`  state, auth and the Supabase client
- `src/components/`  shared UI (none yet)
- `supabase/`   database schema and migrations

The currency choice (step V6) needs `supabase/migrations/2026-12-17-profile-currency.sql` run once on an existing project.

The language choice (step V7) is stored on the phone, not the account, so it needs no migration. English and French are offered; "Phone language" follows the phone and falls back to English.

Carry-over (step 5.0) needs `supabase/migrations/2026-12-18-envelope-carry-over.sql` run once on an existing project.
