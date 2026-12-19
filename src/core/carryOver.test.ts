import { carriedInFor, earliestCarryMonth, withCarryOver } from "./carryOver";
import { MonthBudget } from "./monthBudgets";
import { Envelope, Expense, envelopeStatus } from "./envelopes";

const env = (over: Partial<Envelope> = {}): Envelope => ({
    id: "fun",
    name: "Fun",
    budgeted: 100_000,
    carryOver: true,
    carryFrom: "2026-10",
    ...over,
});
const spend = (date: string, amount: number, envelopeId = "fun"): Expense => ({ id: `${date}-${amount}`, envelopeId, amount, date });

describe("carriedInFor", () => {
    it("is 0 when the switch is off, has no start month, or the month is not after the start", () => {
        expect(carriedInFor(env({ carryOver: false }), [], "2026-12")).toBe(0);
        expect(carriedInFor(env({ carryFrom: null }), [], "2026-12")).toBe(0);
        expect(carriedInFor(env(), [], "2026-10")).toBe(0);
        expect(carriedInFor(env(), [], "2026-09")).toBe(0);
    });

    it("carries the whole budget of a month with no spending", () => {
        expect(carriedInFor(env(), [], "2026-11")).toBe(100_000);
    });

    it("keeps adding unspent money month after month", () => {
        const spending = [spend("2026-10-05", 30_000), spend("2026-11-20", 60_000)];
        // Oct: 100 - 30 = 70 carried. Nov: 100 + 70 - 60 = 110 carried. Dec starts with 110.
        expect(carriedInFor(env(), spending, "2026-12")).toBe(110_000);
    });

    it("does not carry overspending: a month that ended below zero starts at 0", () => {
        const spending = [spend("2026-10-05", 150_000)];
        expect(carriedInFor(env(), spending, "2026-11")).toBe(0);
        // The next month starts clean from the monthly budget.
        expect(carriedInFor(env(), spending, "2026-12")).toBe(100_000);
    });

    it("counts refunds as money back and ignores other envelopes and later months", () => {
        const spending = [
            spend("2026-10-05", 40_000),
            spend("2026-10-06", -10_000),
            spend("2026-10-07", 99_000, "rent"),
            spend("2026-12-01", 99_000),
        ];
        expect(carriedInFor(env(), spending, "2026-11")).toBe(70_000);
        expect(carriedInFor(env(), spending, "2026-12")).toBe(170_000);
    });

    it("works across a year end", () => {
        expect(carriedInFor(env({ carryFrom: "2026-11" }), [], "2027-02")).toBe(300_000);
    });
});

describe("withCarryOver", () => {
    it("fills carriedIn only for envelopes that carry over, and leaves the rest unchanged", () => {
        const plain: Envelope = { id: "rent", name: "Rent", budgeted: 450_000 };
        const result = withCarryOver([env(), plain], [], "2026-11");
        expect(result[0]?.carriedIn).toBe(100_000);
        expect(result[1]).toBe(plain);
    });

    it("uses each past month's own budget when per-month budgets exist (step 5.2)", () => {
        // October's budget was 50, November's 200 (base is 100). Nothing was spent.
        // Oct carries 50, Nov carries 50 + 200 = 250 into December.
        const budgets: MonthBudget[] = [
            { envelopeId: "fun", month: "2026-10", budgeted: 50_000 },
            { envelopeId: "fun", month: "2026-11", budgeted: 200_000 },
        ];
        expect(withCarryOver([env()], [], "2026-12", budgets)[0]?.carriedIn).toBe(250_000);
        // Without the rows the old approximation uses the current budget for every month.
        expect(withCarryOver([env()], [], "2026-12")[0]?.carriedIn).toBe(200_000);
    });
});

describe("status with carry-over", () => {
    it("can spend the monthly budget plus what was carried in", () => {
        const e = { ...env(), carriedIn: 50_000 };
        const status = envelopeStatus(e, [spend("2026-12-02", 120_000)]);
        expect(status).toMatchObject({ budgeted: 150_000, carriedIn: 50_000, remaining: 30_000, usedPercent: 80, level: "warning" });
    });

    it("an envelope without carry-over behaves as before", () => {
        expect(envelopeStatus({ id: "a", name: "A", budgeted: 100_000 }, [])).toMatchObject({ budgeted: 100_000, carriedIn: 0, remaining: 100_000 });
    });
});

describe("earliestCarryMonth", () => {
    it("is the oldest start month, or null", () => {
        expect(earliestCarryMonth([env({ carryFrom: "2026-11" }), env({ id: "b", carryFrom: "2026-09" }), env({ id: "c", carryOver: false })])).toBe("2026-09");
        expect(earliestCarryMonth([env({ carryOver: false })])).toBeNull();
    });
});
