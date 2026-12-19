// Things only the signed-in account can do (step V3).

import { getSupabase } from "./supabase";

/**
 * Changes the password. Asks Supabase to check the current one first, so a phone that was left unlocked
 * cannot be used to take over the account.
 */
export async function changePassword(current: string, next: string): Promise<{ error: string | null }> {
    const supabase = getSupabase();
    if (!supabase) return { error: "Supabase is not configured" };

    const { data: userData, error: userError } = await supabase.auth.getUser();
    const email = userData.user?.email;
    if (userError || !email) return { error: "Sign in again to change your password" };

    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) return { error: "Your current password is not correct" };

    const { error } = await supabase.auth.updateUser({ password: next });
    return { error: error?.message ?? null };
}

/**
 * Permanently deletes the signed-in account and all of its data (envelopes, expenses, budgets).
 * Asks Supabase to check the password first, like changePassword, so a phone left unlocked
 * cannot be used to destroy the account. The database function only deletes the caller's own row.
 */
export async function deleteAccount(password: string): Promise<{ error: string | null }> {
    const supabase = getSupabase();
    if (!supabase) return { error: "Supabase is not configured" };

    const { data: userData, error: userError } = await supabase.auth.getUser();
    const email = userData.user?.email;
    if (userError || !email) return { error: "Sign in again to change your password" };

    const check = await supabase.auth.signInWithPassword({ email, password });
    if (check.error) return { error: "Your current password is not correct" };

    const { error } = await supabase.rpc("delete_own_account");
    return { error: error?.message ?? null };
}
