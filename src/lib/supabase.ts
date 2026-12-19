// Supabase client (Phase 4). Pure setup — no React.
// Keys come from EXPO_PUBLIC_ env vars (see README). Until they are set the
// client is null and the app keeps using the in-memory sample store.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = Boolean(url && anon && !url.includes("YOUR_"));

export type Database = {
  public: {
    Tables: {
      envelopes: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          budgeted: number;
          created_at: string;
          archived_at: string | null;
          carry_over: boolean;
          carry_from: string | null;
        };
        Insert: {
          id: string;
          user_id: string;
          name: string;
          budgeted: number;
          created_at?: string;
          archived_at?: string | null;
          carry_over?: boolean;
          carry_from?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          budgeted?: number;
          created_at?: string;
          archived_at?: string | null;
          carry_over?: boolean;
          carry_from?: string | null;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          user_id: string;
          envelope_id: string;
          amount: number;
          date: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          envelope_id: string;
          amount: number;
          date: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          envelope_id?: string;
          amount?: number;
          date?: string;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      month_income: {
        Row: {
          user_id: string;
          month: string;
          income: number;
          one_month: boolean;
        };
        Insert: {
          user_id: string;
          month: string;
          income: number;
          one_month?: boolean;
        };
        Update: {
          user_id?: string;
          month?: string;
          income?: number;
          one_month?: boolean;
        };
        Relationships: [];
      };
      envelope_budgets: {
        Row: {
          user_id: string;
          envelope_id: string;
          month: string;
          budgeted: number;
          one_month: boolean;
        };
        Insert: {
          user_id: string;
          envelope_id: string;
          month: string;
          budgeted: number;
          one_month?: boolean;
        };
        Update: {
          user_id?: string;
          envelope_id?: string;
          month?: string;
          budgeted?: number;
          one_month?: boolean;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          user_id: string;
          display_name: string;
          theme: string;
          currency: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          display_name?: string;
          theme?: string;
          currency?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          display_name?: string;
          theme?: string;
          currency?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      delete_own_account: {
        Args: Record<string, never>;
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

const isReactNative = typeof navigator !== "undefined" && navigator.product === "ReactNative";
const canUseStorage = isReactNative || typeof window !== "undefined";

// Expo Router's web server rendering runs in Node where `window` is undefined,
// which causes AsyncStorage's web implementation to throw.
const noopStorage = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

let client: SupabaseClient<Database> | null = null;

if (supabaseConfigured) {
  client = createClient<Database>(url, anon, {
    auth: {
      storage: canUseStorage ? AsyncStorage : noopStorage,
      autoRefreshToken: canUseStorage,
      persistSession: canUseStorage,
      detectSessionInUrl: false,
    },
  });
}

/** Null when EXPO_PUBLIC_SUPABASE_* are missing. Screens must handle that. */
export function getSupabase(): SupabaseClient<Database> | null {
  return client;
}
