// EXAMPLE DATA for Phase 2. Replaced by the real database in Phase 4.
// Dates are fixed so the screen looks the same whenever you run it.

import { Envelope, Expense } from "../core/envelopes";
import { toMillimes } from "../core/money";

export const SAMPLE_TODAY = "2026-12-13";
export const SAMPLE_MONTH = "2026-12";
export const SAMPLE_INCOME = toMillimes("1200");

export const sampleEnvelopes: Envelope[] = [
    { id: "rent", name: "Rent", budgeted: toMillimes("450") },
    { id: "groceries", name: "Groceries", budgeted: toMillimes("300") },
    { id: "eating-out", name: "Eating out", budgeted: toMillimes("120") },
    { id: "transport", name: "Transport", budgeted: toMillimes("80") },
    { id: "phone", name: "Phone bill", budgeted: toMillimes("25") },
    { id: "fun", name: "Fun", budgeted: toMillimes("60") },
    { id: "savings", name: "Savings", budgeted: toMillimes("150") },
];

const e = (id: string, envelopeId: string, amount: string, date: string): Expense => ({
    id,
    envelopeId,
    amount: toMillimes(amount),
    date,
});

export const sampleExpenses: Expense[] = [
    e("1", "rent", "450", "2026-12-01"),
    e("2", "phone", "25", "2026-12-01"),
    e("3", "groceries", "62.400", "2026-12-02"),
    e("4", "transport", "30", "2026-12-03"),
    e("5", "eating-out", "18.500", "2026-12-05"),
    e("6", "groceries", "48.750", "2026-12-06"),
    e("7", "fun", "12", "2026-12-07"),
    e("8", "transport", "28", "2026-12-08"),
    e("9", "groceries", "55", "2026-12-09"),
    e("10", "eating-out", "11.500", "2026-12-10"),
    e("11", "transport", "34", "2026-12-11"),
    e("12", "groceries", "48.850", "2026-12-12"),
    // November: must not appear in December's numbers.
    e("13", "groceries", "99", "2026-11-28"),
];
