// Session state for Phase 4. Screens use this to know who is signed in.
// Until Supabase keys are configured the hook always reports "no session"
// and isConfigured = false so the rest of the app keeps working offline.

import { Session, User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { getSupabase, supabaseConfigured } from "../lib/supabase";

export interface AuthState {
  /** True when EXPO_PUBLIC_SUPABASE_URL and ANON_KEY are set. */
  isConfigured: boolean;
  /** Still restoring the persisted session from AsyncStorage. */
  loading: boolean;
  session: Session | null;
  user: User | null;
}

const offline: AuthState = {
  isConfigured: false,
  loading: false,
  session: null,
  user: null,
};

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>(() =>
    supabaseConfigured
      ? { isConfigured: true, loading: true, session: null, user: null }
      : offline,
  );

  useEffect(() => {
    if (!supabaseConfigured) return;

    const supabase = getSupabase();
    if (!supabase) return;

    let cancelled = false;

    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setState({
        isConfigured: true,
        loading: false,
        session: data.session,
        user: data.session?.user ?? null,
      });
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({
        isConfigured: true,
        loading: false,
        session,
        user: session?.user ?? null,
      });
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}

export async function signIn(email: string, password: string): Promise<{ error: string | null }> {
  const supabase = getSupabase();
  if (!supabase) return { error: "Supabase is not configured" };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error: error?.message ?? null };
}

export interface SignUpResult {
  error: string | null;
  /** True when the account was created but the person must confirm their email before signing in. */
  needsConfirmation: boolean;
}

export async function signUp(email: string, password: string): Promise<SignUpResult> {
  const supabase = getSupabase();
  if (!supabase) return { error: "Supabase is not configured", needsConfirmation: false };
  const { data, error } = await supabase.auth.signUp({ email, password });
  // With email confirmation switched off Supabase returns a session straight away.
  return { error: error?.message ?? null, needsConfirmation: !error && !data.session };
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  await supabase.auth.signOut();
}

/** Sends the "reset your password" email. The link opens the project's Supabase site address. */
export async function sendPasswordReset(email: string): Promise<{ error: string | null }> {
  const supabase = getSupabase();
  if (!supabase) return { error: "Supabase is not configured" };
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  return { error: error?.message ?? null };
}
