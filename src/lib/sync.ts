// Connects sign-in to the store (step 4.2). Runs once, the first time a screen asks for budget data.
// Does nothing when Supabase is not configured: the app stays on sample data.

import { Session } from "@supabase/supabase-js";

import { supabaseApi } from "./budgetApi";
import { connect, disconnect } from "./budgetStore";
import { getSupabase } from "./supabase";

let started = false;

export function ensureSync(): void {
    if (started) return;
    const supabase = getSupabase();
    if (!supabase) return;
    started = true;

    const api = supabaseApi(supabase);
    const apply = (session: Session | null) => {
        if (session) void connect(api, session.user.id);
        else disconnect();
    };

    supabase.auth.getSession().then(({ data }) => apply(data.session));
    supabase.auth.onAuthStateChange((_event, session) => apply(session));
}
