import { MonthBudget, resolveBudgets } from "./monthBudgets";

const env = (id: string, budgeted: number) => ({ id, name: id, budgeted });
const row = (envelopeId: string, month: string, budgeted: number): MonthBudget => ({ envelopeId, month, budgeted });

describe("resolveBudgets", () => {
    it("keeps the base budget when there are no rows", () => {
        const envelopes = [env("rent", 100)];
        expect(resolveBudgets(envelopes, [], "2026-12")).toEqual(envelopes);
    });

    it("uses the row of the month itself", () => {
        const rows = [row("rent", "2026-12", 200)];
        expect(resolveBudgets([env("rent", 100)], rows, "2026-12")[0].budgeted).toBe(200);
    });

    it("uses the latest earlier row when the month has none", () => {
        const rows = [row("rent", "2026-10", 150), row("rent", "2026-12", 200)];
        expect(resolveBudgets([env("rent", 100)], rows, "2026-11")[0].budgeted).toBe(150);
    });

    it("ignores rows after the viewed month", () => {
        const rows = [row("rent", "2027-01", 300), row("rent", "2026-11", 150)];
        expect(resolveBudgets([env("rent", 100)], rows, "2026-12")[0].budgeted).toBe(150);
    });

    it("falls back to the base budget for months before the first row", () => {
        const rows = [row("rent", "2026-06", 200)];
        expect(resolveBudgets([env("rent", 100)], rows, "2026-01")[0].budgeted).toBe(100);
        expect(resolveBudgets([env("rent", 100)], rows, "2026-06")[0].budgeted).toBe(200);
    });

    it("resolves each envelope on its own", () => {
        const rows = [row("rent", "2026-12", 200), row("fun", "2026-10", 50)];
        const out = resolveBudgets([env("rent", 100), env("fun", 10), env("other", 5)], rows, "2026-12");
        expect(out.map((e) => e.budgeted)).toEqual([200, 50, 5]);
    });

    it("a one-month row applies to its month and is skipped by later months", () => {
        const rows = [row("rent", "2026-10", 150), { ...row("rent", "2026-12", 500), oneMonth: true }];
        expect(resolveBudgets([env("rent", 100)], rows, "2026-12")[0].budgeted).toBe(500);
        expect(resolveBudgets([env("rent", 100)], rows, "2027-01")[0].budgeted).toBe(150);
    });

    it("a one-month row still loses to a permanent row of the same month range", () => {
        const rows = [
            { ...row("rent", "2026-11", 300), oneMonth: true },
            row("rent", "2026-12", 200),
        ];
        expect(resolveBudgets([env("rent", 100)], rows, "2026-12")[0].budgeted).toBe(200);
        expect(resolveBudgets([env("rent", 100)], rows, "2027-01")[0].budgeted).toBe(200);
    });

    it("does not mutate the input", () => {
        const envelopes = [env("rent", 100)];
        resolveBudgets(envelopes, [row("rent", "2026-12", 200)], "2026-12");
        expect(envelopes[0].budgeted).toBe(100);
    });
});
