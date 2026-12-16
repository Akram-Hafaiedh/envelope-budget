// Connects sign-in to the store (step 4.2). Runs once, the first time a screen asks for budget data.
// Does nothing when Supabase is not configured: the app stays on sample data.

import { Session } from "@supabase/supabase-js";
import { AppState } from "react-native";

import { supabaseApi } from "./budgetApi";
import { connect, disconnect, refreshQuietly } from "./budgetStore";
import { supabaseProfileApi } from "./profileApi";
import { connectProfile, disconnectProfile } from "./profileStore";
import { getSupabase } from "./supabase";

let started = false;

export function ensureSync(): void {
    if (started) return;
    const supabase = getSupabase();
    if (!supabase) return;
    started = true;

    const api = supabaseApi(supabase);
    const profileApi = supabaseProfileApi(supabase);
    const apply = (session: Session | null) => {
        if (session) {
            void connect(api, session.user.id);
            void connectProfile(profileApi, session.user.id);
        } else {
            disconnect();
            disconnectProfile();
        }
    };

    supabase.auth.getSession().then(({ data }) => apply(data.session));
    supabase.auth.onAuthStateChange((_event, session) => apply(session));

    // Step 4.4: the phone may have been asleep and missed changes, and the day may have changed.
    AppState.addEventListener("change", (status) => {
        if (status === "active") void refreshQuietly();
    });
}
