// Carry-over (step 5.0). Pure TypeScript: no React, no Expo.
// An envelope with the carry-over switch on keeps what it did not spend: next month it starts with that
// money on top of its monthly budget. Overspending is not carried: a month that ended below zero starts at 0.
// Counting starts at `carryFrom` (the month the switch was turned on), so turning it on never creates old money.

import { Envelope, Expense, monthOf } from "./envelopes";
import { sum } from "./money";
import { nextMonth } from "./months";

/** Stops a corrupted start month from looping for ever. 50 years. */
const MAX_MONTHS = 600;

/**
 * Money that moves into `month` from the months before it.
 * Month by month: available = budget + carried in; carried out = what is left, never below 0.
 * The envelope's current monthly budget is used for every past month, because past budgets are not stored.
 */
export function carriedInFor(envelope: Envelope, expenses: readonly Expense[], month: string): number {
    if (!envelope.carryOver || !envelope.carryFrom || envelope.carryFrom >= month) return 0;
    const own = expenses.filter((e) => e.envelopeId === envelope.id);
    let carry = 0;
    let m = envelope.carryFrom;
    for (let i = 0; m < month && i < MAX_MONTHS; i++) {
        const spent = sum(own.filter((e) => monthOf(e.date) === m).map((e) => e.amount));
        carry = Math.max(0, envelope.budgeted + carry - spent);
        m = nextMonth(m);
    }
    return carry;
}

/**
 * The envelopes with `carriedIn` filled in for `month`. `earlier` are the expenses of the months before `month`
 * (other expenses are ignored). Envelopes without carry-over come back unchanged.
 */
export function withCarryOver(envelopes: readonly Envelope[], earlier: readonly Expense[], month: string): Envelope[] {
    return envelopes.map((e) => (e.carryOver ? { ...e, carriedIn: carriedInFor(e, earlier, month) } : e));
}

/** The first month the carry-over history is needed from, or null when no envelope carries over. */
export function earliestCarryMonth(envelopes: readonly Envelope[]): string | null {
    const months = envelopes.filter((e) => e.carryOver && e.carryFrom).map((e) => e.carryFrom as string);
    return months.length === 0 ? null : months.reduce((a, b) => (a < b ? a : b));
}
