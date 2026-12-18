-- Step 5.0: carry-over. An envelope with the switch on keeps the money it did not spend: next month it starts
-- with that money on top of its monthly budget. `carry_from` is the first month that counts ("YYYY-MM"),
-- set by the app when the switch is turned on. Paste into the Supabase SQL editor and run once. Safe to run twice.

alter table public.envelopes add column if not exists carry_over boolean not null default false;
alter table public.envelopes add column if not exists carry_from text;

alter table public.envelopes drop constraint if exists envelopes_carry_check;
alter table public.envelopes add constraint envelopes_carry_check check (
  (carry_over = false and carry_from is null)
  or (carry_over = true and carry_from is not null and carry_from ~ '^\d{4}-(0[1-9]|1[0-2])$')
);
