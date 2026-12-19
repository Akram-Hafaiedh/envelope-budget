-- Delete the signed-in user's own account (needed for App Store review).
-- The app calls this through supabase.rpc("delete_own_account"). Deleting the auth.users row
-- cascades to every table keyed by user_id (envelopes, expenses, month_income, profiles,
-- envelope_budgets), so all of the person's data goes with the account.
-- The function only ever deletes auth.uid()'s own row: a signed-in person cannot touch anyone else.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

-- Only a signed-in user may run it; anonymous visitors get nothing.
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
