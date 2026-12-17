// What the profile store needs from the database (step V3), and the Supabase version of it.
// Type-only imports here: nothing in this file starts a Supabase client by itself.

import type { SupabaseClient } from "@supabase/supabase-js";

import { parseCurrency } from "../core/currency";
import { Profile, parseTheme } from "../core/profile";
import type { Database } from "./supabase";

export interface ProfileApi {
    /** Null when the person has never saved a profile. */
    load(userId: string): Promise<Profile | null>;
    /** Creates the profile row the first time, replaces it after. */
    save(userId: string, profile: Profile): Promise<void>;
}

export function supabaseProfileApi(client: SupabaseClient<Database>): ProfileApi {
    return {
        async load(userId) {
            const { data, error } = await client.from("profiles").select("*").eq("user_id", userId).maybeSingle();
            if (error) throw new Error(error.message);
            if (!data) return null;
            return { displayName: data.display_name, theme: parseTheme(data.theme), currency: parseCurrency(data.currency) };
        },
        async save(userId, profile) {
            const { error } = await client.from("profiles").upsert({
                user_id: userId,
                display_name: profile.displayName,
                theme: profile.theme,
                currency: profile.currency,
                updated_at: new Date().toISOString(),
            });
            if (error) throw new Error(error.message);
        },
    };
}
