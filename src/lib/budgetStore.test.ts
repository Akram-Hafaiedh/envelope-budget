import { addExpense, getState, resetStore, subscribe } from "./budgetStore";
import { sampleExpenses } from "./sampleData";

beforeEach(() => resetStore());

describe("budgetStore", () => {
    it("starts with the sample data", () => {
        expect(getState().expenses).toHaveLength(sampleExpenses.length);
    });

    it("adds an expense with a unique id and a new state object", () => {
        const before = getState();
        const a = addExpense({ envelopeId: "fun", amount: 5000, date: "2026-12-13", note: "cinema" });
        const b = addExpense({ envelopeId: "fun", amount: 1000, date: "2026-12-13" });
        expect(a.id).not.toBe(b.id);
        expect(getState()).not.toBe(before);
        expect(before.expenses).toHaveLength(sampleExpenses.length); // old state untouched
        expect(getState().expenses).toHaveLength(sampleExpenses.length + 2);
        expect(getState().expenses.at(-2)).toEqual(a);
    });

    it("tells subscribers, and stops after unsubscribe", () => {
        const listener = jest.fn();
        const off = subscribe(listener);
        addExpense({ envelopeId: "fun", amount: 1000, date: "2026-12-13" });
        expect(listener).toHaveBeenCalledTimes(1);
        off();
        addExpense({ envelopeId: "fun", amount: 1000, date: "2026-12-13" });
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
