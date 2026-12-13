// Validation for the add-expense form (Phase 3). Pure TypeScript: no React, no Expo.

import { Envelope, Expense, isValidIsoDate } from "./envelopes";
import { toMillimes } from "./money";

export interface ExpenseFormInput {
    /** What the person typed, e.g. "12,5". */
    amount: string;
    envelopeId: string | null;
    /** "YYYY-MM-DD" */
    date: string;
    note: string;
}

export type NewExpense = Omit<Expense, "id">;
export type ExpenseFormErrors = Partial<Record<"amount" | "envelope" | "date", string>>;
export type ExpenseFormResult =
    | { ok: true; expense: NewExpense }
    | { ok: false; errors: ExpenseFormErrors };

export function validateExpenseForm(
    input: ExpenseFormInput,
    envelopes: readonly Envelope[],
): ExpenseFormResult {
    const errors: ExpenseFormErrors = {};

    let amount = 0;
    try {
        amount = toMillimes(input.amount);
        if (amount <= 0) errors.amount = "Amount must be more than zero";
    } catch {
        errors.amount = "Enter an amount like 12.500";
    }

    if (!input.envelopeId || !envelopes.some((e) => e.id === input.envelopeId)) {
        errors.envelope = "Pick an envelope";
    }

    if (!isValidIsoDate(input.date.trim())) {
        errors.date = "Use the format YYYY-MM-DD";
    }

    if (Object.keys(errors).length > 0) return { ok: false, errors };

    const note = input.note.trim();
    const expense: NewExpense = {
        envelopeId: input.envelopeId as string,
        amount,
        date: input.date.trim(),
        ...(note ? { note } : {}),
    };
    return { ok: true, expense };
}
