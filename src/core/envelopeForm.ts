// Validation for the envelope and income forms (step 4.3). Pure TypeScript: no React, no Expo.

import { Envelope } from "./envelopes";
import { currencyCode, exampleAmounts } from "./currency";
import { formatPlain, toMillimes } from "./money";

export const MAX_NAME_LENGTH = 40;

export interface EnvelopeFormInput {
    /** What the person typed, e.g. "Groceries". */
    name: string;
    /** What the person typed, e.g. "450" or "12,5". */
    budget: string;
}

export interface EnvelopeValues {
    name: string;
    /** Millimes. */
    budgeted: number;
}

export type EnvelopeFormErrors = Partial<Record<"name" | "budget", string>>;
export type EnvelopeFormResult = { ok: true; values: EnvelopeValues } | { ok: false; errors: EnvelopeFormErrors };

/** `editingId` is the envelope being edited, so it may keep its own name. Null when adding. */
export function validateEnvelopeForm(
    input: EnvelopeFormInput,
    envelopes: readonly Envelope[],
    editingId: string | null,
): EnvelopeFormResult {
    const errors: EnvelopeFormErrors = {};

    const name = input.name.trim().replace(/\s+/g, " ");
    if (!name) {
        errors.name = "Give the envelope a name";
    } else if (name.length > MAX_NAME_LENGTH) {
        errors.name = `Use at most ${MAX_NAME_LENGTH} characters`;
    } else if (envelopes.some((e) => e.id !== editingId && e.name.toLowerCase() === name.toLowerCase())) {
        errors.name = "You already have an envelope with this name";
    }

    let budgeted = 0;
    try {
        budgeted = toMillimes(input.budget);
        if (budgeted < 0) errors.budget = "The budget cannot be negative";
    } catch {
        errors.budget = `Enter an amount like ${exampleAmounts()}`;
    }

    if (Object.keys(errors).length > 0) return { ok: false, errors };
    return { ok: true, values: { name, budgeted } };
}

export type IncomeResult = { ok: true; income: number } | { ok: false; error: string };

export function validateIncome(text: string): IncomeResult {
    try {
        const income = toMillimes(text);
        if (income < 0) return { ok: false, error: "Income cannot be negative" };
        return { ok: true, income };
    } catch {
        return { ok: false, error: `Enter an amount like ${exampleAmounts().replace("450", "1800").replace("12.500", "1800.500").replace("12.50", "1800.50")}` };
    }
}

/** The id stored for a new envelope: its name in lowercase letters and digits, made unique among the existing ids. */
export function envelopeIdFor(name: string, existing: readonly Envelope[]): string {
    const base =
        name
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "envelope";
    const taken = new Set(existing.map((e) => e.id));
    if (!taken.has(base)) return base;
    let n = 2;
    while (taken.has(`${base}-${n}`)) n++;
    return `${base}-${n}`;
}

/** 450000 -> "450.000" (TND) or "450.00" (EUR): the text to put back in an input when editing. */
export function amountToText(millimes: number): string {
    return formatPlain(millimes);
}

export interface AssignmentNote {
    text: string;
    /** True when the envelopes would add up to more than the income. */
    over: boolean;
}

/**
 * The line under the budget field: how the typed budget changes what is left to assign from the income.
 * `editingId` is the envelope being edited (its current budget is not counted twice). Null when adding.
 */
export function assignmentNote(
    income: number,
    envelopes: readonly Envelope[],
    editingId: string | null,
    budgetText: string,
): AssignmentNote {
    const others = envelopes.filter((e) => e.id !== editingId).reduce((total, e) => total + e.budgeted, 0);
    const current = envelopes.find((e) => e.id === editingId)?.budgeted ?? 0;
    let typed: number;
    try {
        typed = toMillimes(budgetText);
    } catch {
        return { text: `${formatPlain(income - others)} ${currencyCode()} available to assign`, over: income - others < 0 };
    }
    if (typed < 0) return { text: "The budget cannot be negative", over: true };
    const left = income - others - typed;
    if (left < 0) return { text: `${formatPlain(-left)} ${currencyCode()} more than your income`, over: true };
    const delta = typed - current;
    if (editingId !== null && delta !== 0) {
        const how = delta > 0 ? "more" : "less";
        return { text: `${formatPlain(Math.abs(delta))} ${how} than now. ${formatPlain(left)} ${currencyCode()} left to assign.`, over: false };
    }
    return { text: `${formatPlain(left)} ${currencyCode()} left to assign from your income`, over: false };
}
