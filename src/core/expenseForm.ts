// Validation for the add-expense form (Phase 3). Pure TypeScript: no React, no Expo.

import { Envelope, Expense, isValidIsoDate } from "./envelopes";
import { tr } from "../i18n";
import { exampleAmounts } from "./currency";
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
        if (amount <= 0) errors.amount = tr("form.amountPositive");
    } catch {
        errors.amount = tr("form.amountExample", { example: exampleAmounts().split(" or ")[1] ?? "" });
    }

    if (!input.envelopeId || !envelopes.some((e) => e.id === input.envelopeId)) {
        errors.envelope = tr("form.pickEnvelope");
    }

    if (!isValidIsoDate(input.date.trim())) {
        errors.date = tr("form.dateFormat");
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

/**
 * What would be left in an envelope after spending the typed amount.
 * Returns null while the amount is empty, invalid or not above zero.
 */
export function remainingAfter(remaining: number, amountText: string): number | null {
    try {
        const amount = toMillimes(amountText);
        return amount > 0 ? remaining - amount : null;
    } catch {
        return null;
    }
}

/** The last few different notes used in one envelope, newest first. Handy as quick suggestions. */
export function recentNotes(expenses: readonly Expense[], envelopeId: string, limit = 3): string[] {
    const sorted = expenses
        .filter((e) => e.envelopeId === envelopeId && e.note)
        .sort((a, b) => b.date.localeCompare(a.date));
    const seen: string[] = [];
    for (const e of sorted) {
        const note = e.note as string;
        if (!seen.includes(note)) seen.push(note);
        if (seen.length === limit) break;
    }
    return seen;
}
