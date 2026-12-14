// What the store needs from the database (step 4.2), and the Supabase version of it.
// Type-only imports here: nothing in this file starts a Supabase client by itself.

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Envelope, Expense } from "../core/envelopes";
import type { NewExpense } from "../core/expenseForm";
import { nextMonth } from "../core/months";
import { envelopeFromRow, expenseFromRow } from "../core/rows";
import type { Database } from "./supabase";

export interface LoadedBudget {
  envelopes: Envelope[];
  /** Only the expenses of the month that was asked for. */
  expenses: Expense[];
  /** Income of that month, or of the latest earlier month, or 0 when none was ever set. */
  income: number;
}

export interface BudgetApi {
  load(userId: string, month: string): Promise<LoadedBudget>;
  /** First sign-in only: create the starter envelopes and the month's income. Safe to run twice. */
  seed(userId: string, month: string, envelopes: readonly Envelope[], income: number): Promise<void>;
  insertExpense(userId: string, expense: NewExpense): Promise<Expense>;
}

function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export function supabaseApi(client: SupabaseClient<Database>): BudgetApi {
  return {
    async load(userId, month) {
      const [envelopes, expenses, income] = await Promise.all([
        client.from("envelopes").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
        client
          .from("expenses")
          .select("*")
          .eq("user_id", userId)
          .gte("date", `${month}-01`)
          .lt("date", `${nextMonth(month)}-01`)
          .order("date", { ascending: true })
          .order("created_at", { ascending: true }),
        client
          .from("month_income")
          .select("*")
          .eq("user_id", userId)
          .lte("month", month)
          .order("month", { ascending: false })
          .limit(1),
      ]);
      return {
        envelopes: (check(envelopes) ?? []).map(envelopeFromRow),
        expenses: (check(expenses) ?? []).map(expenseFromRow),
        income: (check(income) ?? [])[0]?.income ?? 0,
      };
    },

    async seed(userId, month, envelopes, income) {
      // Stagger created_at so the envelopes keep their order when loaded back.
      const base = Date.now();
      const rows = envelopes.map((e, i) => ({
        id: e.id,
        user_id: userId,
        name: e.name,
        budgeted: e.budgeted,
        created_at: new Date(base + i).toISOString(),
      }));
      check(await client.from("envelopes").upsert(rows, { onConflict: "user_id,id", ignoreDuplicates: true }));
      check(
        await client
          .from("month_income")
          .upsert({ user_id: userId, month, income }, { onConflict: "user_id,month", ignoreDuplicates: true }),
      );
    },

    async insertExpense(userId, expense) {
      const result = await client
        .from("expenses")
        .insert({
          user_id: userId,
          envelope_id: expense.envelopeId,
          amount: expense.amount,
          date: expense.date,
          note: expense.note ?? null,
        })
        .select()
        .single();
      return expenseFromRow(check(result));
    },
  };
}
