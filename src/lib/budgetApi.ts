// What the store needs from the database (step 4.2), and the Supabase version of it.
// Type-only imports here: nothing in this file starts a Supabase client by itself.

import type { SupabaseClient } from "@supabase/supabase-js";

import { earliestCarryMonth } from "../core/carryOver";
import type { Envelope, Expense } from "../core/envelopes";
import type { EnvelopeValues } from "../core/envelopeForm";
import type { NewExpense } from "../core/expenseForm";
import type { MonthBudget } from "../core/monthBudgets";
import { nextMonth } from "../core/months";
import { envelopeFromRow, expenseFromRow } from "../core/rows";
import type { Database } from "./supabase";

export interface LoadedBudget {
  /** Envelopes that are not archived, oldest first. */
  envelopes: Envelope[];
  /** Archived envelopes (step V4). Hidden from the lists and the totals. */
  archived: Envelope[];
  /** Only the expenses of the month that was asked for. */
  expenses: Expense[];
  /** Step 5.0: expenses of the months before it, only of envelopes that carry over (needed for the carried-in money). */
  history?: Expense[];
  /** Income of that month, or of the latest earlier month, or 0 when none was ever set. */
  income: number;
  /** Step 5.2: per-month budgets up to and including that month. The latest row per envelope wins. */
  budgets?: MonthBudget[];
}

export interface BudgetApi {
  load(userId: string, month: string): Promise<LoadedBudget>;
  /** First sign-in only: create the starter envelopes and the month's income. Safe to run twice. */
  seed(userId: string, month: string, envelopes: readonly Envelope[], income: number): Promise<void>;
  insertExpense(userId: string, expense: NewExpense): Promise<Expense>;
  /** Step V4. Changes an expense; a different envelopeId moves it. */
  updateExpense(userId: string, id: string, values: NewExpense): Promise<Expense>;
  deleteExpense(userId: string, id: string): Promise<void>;
  /**
   * Step 4.3 + 5.2. `id` is chosen by the app. Fails when the person already has an envelope with this id.
   * The budget is saved as the budget of `month` only; other months keep theirs.
   */
  insertEnvelope(userId: string, envelope: Envelope): Promise<Envelope>;
  /**
   * `carryFrom` is only used when `values.carryOver` is set: the month the switch was turned on (null turns it off).
   * `oneMonth` marks the budget row as "this month only". `month` gets the budget.
   */
  updateEnvelope(
    userId: string,
    id: string,
    values: EnvelopeValues & { carryFrom?: string | null; oneMonth?: boolean },
    month: string,
  ): Promise<Envelope>;
  /** Refuses (throws HAS_EXPENSES_MESSAGE) when the envelope has any expense, in any month. */
  deleteEnvelope(userId: string, id: string): Promise<void>;
  /** Step V4. Hides the envelope; its expenses stay. */
  archiveEnvelope(userId: string, id: string): Promise<void>;
  restoreEnvelope(userId: string, id: string): Promise<void>;
  /** Sets the income of one month, replacing what was there. `oneMonth` marks it "this month only". */
  setIncome(userId: string, month: string, income: number, oneMonth?: boolean): Promise<void>;
  /**
   * Step 4.4. Calls `onChange` whenever this person's envelopes, expenses or income change in the database
   * (from any device, this one included), and after the connection came back. Returns the function that stops listening.
   */
  subscribe(userId: string, onChange: () => void): () => void;
}

const LIVE_TABLES = ["envelopes", "expenses", "month_income", "envelope_budgets"] as const;

export const HAS_EXPENSES_MESSAGE = "This envelope has expenses. Set its budget to 0 instead of deleting it.";

function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export function supabaseApi(client: SupabaseClient<Database>): BudgetApi {
  return {
    async load(userId, month) {
      const [envelopes, expenses, income, budgets] = await Promise.all([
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
          // A "this month only" row counts for its own month and is invisible to later months.
          .or(`month.eq.${month},one_month.eq.false`)
          .order("month", { ascending: false })
          .limit(1),
        client.from("envelope_budgets").select("*").eq("user_id", userId).lte("month", month),
      ]);
      const rows = check(envelopes) ?? [];
      const all = rows.map(envelopeFromRow);
      // Carry-over needs the spending of the months before this one, but only for envelopes that carry over.
      const from = earliestCarryMonth(all);
      let history: Expense[] = [];
      if (from && from < month) {
        const ids = all.filter((e) => e.carryOver).map((e) => e.id);
        const past = await client
          .from("expenses")
          .select("*")
          .eq("user_id", userId)
          .in("envelope_id", ids)
          .gte("date", `${from}-01`)
          .lt("date", `${month}-01`);
        history = (check(past) ?? []).map(expenseFromRow);
      }
      return {
        envelopes: rows.filter((r) => !r.archived_at).map(envelopeFromRow),
        archived: rows.filter((r) => r.archived_at).map(envelopeFromRow),
        expenses: (check(expenses) ?? []).map(expenseFromRow),
        history,
        income: (check(income) ?? [])[0]?.income ?? 0,
        budgets: (check(budgets) ?? []).map((b) => ({
          envelopeId: b.envelope_id,
          month: b.month,
          budgeted: b.budgeted,
          oneMonth: b.one_month,
        })),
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

    async updateExpense(userId, id, values) {
      const result = await client
        .from("expenses")
        .update({
          envelope_id: values.envelopeId,
          amount: values.amount,
          date: values.date,
          note: values.note ?? null,
        })
        .eq("user_id", userId)
        .eq("id", id)
        .select()
        .single();
      return expenseFromRow(check(result));
    },

    async deleteExpense(userId, id) {
      check(await client.from("expenses").delete().eq("user_id", userId).eq("id", id));
    },

    async insertEnvelope(userId, envelope) {
      const result = await client
        .from("envelopes")
        .insert({
          id: envelope.id,
          user_id: userId,
          name: envelope.name,
          budgeted: envelope.budgeted,
          carry_over: !!envelope.carryOver,
          carry_from: envelope.carryOver ? (envelope.carryFrom ?? null) : null,
        })
        .select()
        .single();
      return envelopeFromRow(check(result));
    },

    async updateEnvelope(userId, id, values, month) {
      const result = await client
        .from("envelopes")
        .update({
          name: values.name,
          ...(values.carryOver === undefined
            ? {}
            : { carry_over: values.carryOver, carry_from: values.carryOver ? (values.carryFrom ?? null) : null }),
        })
        .eq("user_id", userId)
        .eq("id", id)
        .select()
        .single();
      // Step 5.2: the budget belongs to the month being looked at, not to the envelope itself.
      check(
        await client
          .from("envelope_budgets")
          .upsert(
            { user_id: userId, envelope_id: id, month, budgeted: values.budgeted, one_month: !!values.oneMonth },
            { onConflict: "user_id,envelope_id,month" },
          ),
      );
      return { ...envelopeFromRow(check(result)), budgeted: values.budgeted };
    },

    async deleteEnvelope(userId, id) {
      // Deleting an envelope would also delete its expenses (foreign key cascade), so look first.
      const used = await client
        .from("expenses")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("envelope_id", id);
      if (used.error) throw new Error(used.error.message);
      if ((used.count ?? 0) > 0) throw new Error(HAS_EXPENSES_MESSAGE);
      check(await client.from("envelopes").delete().eq("user_id", userId).eq("id", id));
    },

    async archiveEnvelope(userId, id) {
      check(
        await client
          .from("envelopes")
          .update({ archived_at: new Date().toISOString() })
          .eq("user_id", userId)
          .eq("id", id),
      );
    },

    async restoreEnvelope(userId, id) {
      check(await client.from("envelopes").update({ archived_at: null }).eq("user_id", userId).eq("id", id));
    },

    async setIncome(userId, month, income, oneMonth) {
      check(
        await client
          .from("month_income")
          .upsert({ user_id: userId, month, income, one_month: !!oneMonth }, { onConflict: "user_id,month" }),
      );
    },

    subscribe(userId, onChange) {
      const channel = client.channel(`budget:${userId}`);
      for (const table of LIVE_TABLES) {
        channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `user_id=eq.${userId}` }, () => onChange());
      }
      // The first "SUBSCRIBED" is the connection just made (the data was loaded a moment ago). Later ones mean the
      // connection dropped and came back, so changes may have been missed: ask for a reload.
      let first = true;
      channel.subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (first) first = false;
        else onChange();
      });
      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}
