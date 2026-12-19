// Per-month budgets (step 5.2). Pure TypeScript: no React, no Expo.
// `envelopes.budgeted` is the base budget. A row in `envelope_budgets` overrides it from its month on:
// the budget of month M is the row with the latest month <= M, or the base budget when there is none.
// This is the same "latest earlier month" rule the income uses.

export interface MonthBudget {
    envelopeId: string;
    /** "YYYY-MM". */
    month: string;
    /** Millimes. */
    budgeted: number;
    /** "This month only" (5.2): the row applies to its month and is skipped by later months. */
    oneMonth?: boolean;
}

/**
 * The envelopes with `budgeted` replaced by the budget of `month`. `rows` may hold any months;
 * rows after `month` are ignored, and the latest row at or before it wins per envelope.
 */
export function resolveBudgets<E extends { id: string; budgeted: number }>(
    envelopes: readonly E[],
    rows: readonly MonthBudget[],
    month: string,
): E[] {
    const latest = new Map<string, MonthBudget>();
    for (const row of rows) {
        if (row.month > month) continue;
        // A "this month only" row counts for its own month and is invisible to every later one.
        if (row.oneMonth && row.month < month) continue;
        const current = latest.get(row.envelopeId);
        if (!current || row.month > current.month) latest.set(row.envelopeId, row);
    }
    if (latest.size === 0) return [...envelopes];
    return envelopes.map((e) => {
        const hit = latest.get(e.id);
        return hit ? { ...e, budgeted: hit.budgeted } : e;
    });
}
