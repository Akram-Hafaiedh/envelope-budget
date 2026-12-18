// Database rows <-> app types (step 4.2). Pure TypeScript: no React, no Expo, no Supabase import.
// The row shapes match supabase/schema.sql. Extra columns (user_id, created_at) are ignored.

import { Envelope, Expense } from "./envelopes";

export interface EnvelopeRow {
  id: string;
  name: string;
  budgeted: number;
  /** Set when the envelope is archived. */
  archived_at?: string | null;
  /** Step 5.0 */
  carry_over?: boolean;
  carry_from?: string | null;
}

export interface ExpenseRow {
  id: string;
  envelope_id: string;
  amount: number;
  /** "YYYY-MM-DD" */
  date: string;
  note: string | null;
}

export function envelopeFromRow(row: EnvelopeRow): Envelope {
  const envelope: Envelope = { id: row.id, name: row.name, budgeted: row.budgeted };
  if (row.carry_over && row.carry_from) {
    envelope.carryOver = true;
    envelope.carryFrom = row.carry_from;
  }
  return envelope;
}

export function expenseFromRow(row: ExpenseRow): Expense {
  const expense: Expense = { id: row.id, envelopeId: row.envelope_id, amount: row.amount, date: row.date };
  if (row.note) expense.note = row.note;
  return expense;
}
