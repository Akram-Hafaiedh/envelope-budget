# Project rules

- Expo + TypeScript (strict) + Expo Router. Mobile-first, Android first.
- Currency is TND. Store ALL money as integer millimes (1 TND = 1000 millimes). Never floats.
- Business logic lives in `src/core` as pure functions with no React or Expo imports.
  Every function there has unit tests.
- Use `npx expo install` (not `npm install`) for Expo-related packages.
- Build in small phases. Do one phase, stop, and tell me what to test.
- Keep it simple: no extra libraries unless I ask.

## Budgeting model: envelopes
- At the start of each month, income is assigned to envelopes (categories).
- Each envelope shows: budgeted / spent / remaining.
- Habitual expenses are envelopes that auto-fund each month.
- Savings goals are envelopes too.

## Envelope rules (decided in Phase 1)
- Level: ok under 80% used, warning from 80% to exactly 100%, over when spent > budgeted.
- Pace alert: used% is more than 15 points ahead of the % of the month elapsed.
- Pace alert is only shown while money is left and something was spent (a paid fixed bill is not a pace problem).
- Moving money: only the unspent part of the source envelope can be moved.
- Unassigned = income - sum of budgets. Negative means over-assigned.
- Percentages are whole numbers, rounded down. Dates are "YYYY-MM-DD" strings.
- Screens live in `src/app/` (Expo Router). Sample data is in `src/lib/sampleData.ts` until Phase 4.
- Signed out, the app shows sample data in memory and pretends today is 2026-12-13 (`SAMPLE_TODAY`).
- Signed in (step 4.2): `src/lib/sync.ts` connects sign-in to `src/lib/budgetStore.ts`, which loads through a `BudgetApi` (`src/lib/budgetApi.ts`, the only file that queries Supabase). Screens read it through `useBudget` and never call Supabase.
- Synced mode uses the device's date and loads only the current month's expenses. Saving an expense goes to the database first, so it needs a connection; a failure is shown and nothing unsaved appears.
- A new account (no envelopes and no income) gets the starter envelopes (the sample ones) and the sample income; it can then edit them. Someone who deleted all their envelopes does not get the starter ones back. A month with no income row uses the latest earlier month's income.
- Editing (step 4.3): add, rename, re-budget and delete envelopes, and set the current month's income, all through the store (same pessimistic saves). Envelope ids are slugs made from the name (`envelopeIdFor`). An envelope that has expenses in any month cannot be deleted (the foreign key would delete them too): set its budget to 0. Form rules live in `src/core/envelopeForm.ts`.
- Look and feel (visual update, step V1): colours and fonts come from `useTheme()` (light and dark tokens, `fonts.*` for Manrope weights). Each envelope gets an icon and colour from its name via `envelopeLook` (nothing stored). Shared pieces live in `src/components/` (Icon, Ring, HeroBar, GradientFill, PressableScale). Screens use the native keyboard for amounts. Designs: the "Envelope Budget redesign" canvas.
- Expenses and archive (step V4): tap an expense on the envelope screen to edit, move (pick another envelope) or delete it (`ExpenseForm` is shared with Add expense). Archiving an envelope sets `envelopes.archived_at`: hidden from lists and totals, expenses stay; restore from Home > Archived envelopes. Delete only works for envelopes with no expenses.
- Profile (step V3): `profiles` table (name, theme system|light|dark), read through `profileStore`/`useProfile`; `useTheme()` follows the account's choice and falls back to the phone when signed out or "system". A copy of the profile is kept on the phone so the right theme shows at start. Password change re-checks the current password first (`src/lib/account.ts`).
- Live updates (step 4.4): after the first load the store listens through `BudgetApi.subscribe` (Supabase Realtime) and reloads quietly (`refreshQuietly`, no spinner, no error card, 300 ms debounce) when a change arrives, and when the app comes back to the front. A quiet reload never overwrites a save of this device that is in progress or finished meanwhile; it reloads again. The three tables must be in the `supabase_realtime` publication (schema.sql, or `supabase/migrations/2026-12-14-realtime.sql`).
- Carry-over (step 5.0): each envelope has a switch (`carryOver`, `carryFrom` = month it was turned on; columns `carry_over`, `carry_from`). Off (default): each month starts from the same budget. On: next month starts with last month's unspent money on top (`src/core/carryOver.ts`, `withCarryOver`; `carriedIn` is worked out, never stored). Overspending is not carried. Counting starts at `carryFrom`, never earlier. Each past month of the chain uses its own budget when a per-month row exists (5.2). `EnvelopeStatus.budgeted` = monthly budget + carriedIn; `unassigned` uses the monthly budget only. Month switcher (step 5.1): `state.month` is the month being looked at, `state.realMonth` the device's month; `today` is the real day in the current month, the last day of a past month, the first day of a later one (`asOfDate`). `viewMonth(month)` loads another month (any month, past or future, `canViewMonth`); reloads keep the chosen month, and the current month keeps following the device date. Home has the switcher in synced mode only.
- Per-month budgets (step 5.2): `envelope_budgets` table, one row per (user, envelope, month). `envelopes.budgeted` is the base budget, used for months before an envelope's first row. The budget of month M is the latest row ≤ M, else the base (`src/core/monthBudgets.ts`, `resolveBudgets`) — the same fallback rule as income. Editing an envelope's budget saves a row for the viewed month only (`updateEnvelope` takes the month); name and carry-over stay global. A row flagged `one_month` ("this month only", chosen on the edit screens) applies to its month and is skipped by later months, which fall back to the previous permanent row or the base — `month_income` has the same flag and the load query filters it with `or(month.eq.M,one_month.eq.false)`. Sample mode keeps one global budget (single fixed month).

## Phases
0. Money core (`src/core/money.ts`)  <- done in v0
1. Envelope math (`src/core/envelopes.ts`)  <- done in v1
2. Local screen listing this month's envelopes (hardcoded data)  <- done in v2 (`src/app/envelopes.tsx`)
3. Add-expense form  <- done in v3 (`src/app/add-expense.tsx`, `src/core/expenseForm.ts`)
4. Supabase: auth + sync  <- 4.1 sign-in, 4.2 load + save expenses, 4.3 edit envelopes and income, 4.4 live updates between devices done; visual update V1 (new Home and Add expense) and V2 (envelope detail screen, redesigned envelope and income forms) done, V3 (profile with email, theme saved on the account, change password) done, V4 (edit/delete/move expenses, archive envelopes) done, V5 (sign in / create account redesign, email check, friendlier errors, forgot password) done, V6 (currency picker: label and decimals only, saved on the account) done, V7 (language: English and French, a device setting) done; 5.0 per-envelope carry-over switch done; 5.1 month switcher done; 5.2 per-month budgets done; then: phase 5 (goals, quick text entry, sharing)
5. Goals, quick text entry, sharing
- Entry point: `/` (`src/app/index.tsx`) is a smart router, not a screen. Signed in → `/envelopes` (its empty state covers new accounts). Signed out → the welcome screen once, then remembered (`welcomeSeen` flag via `src/lib/onboarding.ts`) so sample-data users are not asked again. `/login` accepts `?mode=signup`.
- Text (V7): every word on screen comes from `src/i18n/en.ts` + `fr.ts` (both generated-looking key lists; add a key to BOTH, a test checks they match). Screens use `const { t, lang } = useT()`; date helpers and `shownName` take `lang`. Core validators use `tr()` (current language when something happens). Store/API errors stay English constants and screens show them through `localizeError`. Never name a callback parameter `t`.
- Money text (V6): screens get it from `useMoney()` (`money.plain`, `money.format`, `money.code`), never from `formatPlain`/`formatMoney` directly. The app uses the React Compiler, which would keep old text after a currency change. Amounts are always stored in thousandths; a 2-decimal currency just shows two of the three. 3-decimal currencies (TND, LYD) trim trailing zeros when showing: "12.500" displays as "12.5", "450.000" as "450"; 2-decimal currencies keep both decimals. Separators follow the language by default (en "1,234.567", fr "1 234,567") and can be customized on Profile > Number format (`src/core/numberFormat.ts`, `numberFormatStore`, `useNumberFormat`): thousands separator, decimal separator, hide-trailing-zeros; the language's format is the default and a saved custom choice overrides it. `formatPlain`/`formatMoney` take an optional `NumberFormat` (default `activeNumberFormat()`); `toMillimes` accepts grouped input ("1,200.50", "1 200,50") — the rightmost separator is the decimal, spaces/nnbsp are ignored.
