import { Envelope } from "./envelopes";
import { ExpenseFormInput, recentNotes, remainingAfter, validateExpenseForm } from "./expenseForm";

const envelopes: Envelope[] = [
    { id: "food", name: "Food", budgeted: 300000 },
    { id: "transport", name: "Transport", budgeted: 80000 },
];

const valid: ExpenseFormInput = { amount: "12,5", envelopeId: "food", date: "2026-12-13", note: "" };

describe("validateExpenseForm", () => {
    it("accepts a valid form and converts the amount to millimes", () => {
        const r = validateExpenseForm(valid, envelopes);
        expect(r).toEqual({ ok: true, expense: { envelopeId: "food", amount: 12500, date: "2026-12-13" } });
    });

    it("trims the note, and leaves it out when empty", () => {
        const withNote = validateExpenseForm({ ...valid, note: "  taxi to work " }, envelopes);
        expect(withNote.ok && withNote.expense.note).toBe("taxi to work");
        const blank = validateExpenseForm({ ...valid, note: "   " }, envelopes);
        expect(blank.ok && blank.expense).not.toHaveProperty("note");
    });

    it.each(["", "abc", "1.2345", "12 TND"])("rejects the amount %j as unreadable", (amount) => {
        const r = validateExpenseForm({ ...valid, amount }, envelopes);
        expect(r).toEqual({ ok: false, errors: { amount: "Enter an amount like 12.500" } });
    });

    it.each(["0", "0.000", "-5"])("rejects the amount %j as not above zero", (amount) => {
        const r = validateExpenseForm({ ...valid, amount }, envelopes);
        expect(r).toEqual({ ok: false, errors: { amount: "Amount must be more than zero" } });
    });

    it("requires a real envelope", () => {
        for (const envelopeId of [null, "", "nope"]) {
            const r = validateExpenseForm({ ...valid, envelopeId }, envelopes);
            expect(r).toEqual({ ok: false, errors: { envelope: "Pick an envelope" } });
        }
    });

    it("requires a real date", () => {
        for (const date of ["13/12/2026", "2026-02-30", ""]) {
            const r = validateExpenseForm({ ...valid, date }, envelopes);
            expect(r).toEqual({ ok: false, errors: { date: "Use the format YYYY-MM-DD" } });
        }
    });

    it("reports every problem at once", () => {
        const r = validateExpenseForm({ amount: "", envelopeId: null, date: "x", note: "" }, envelopes);
        expect(r.ok).toBe(false);
        expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["amount", "date", "envelope"]);
    });
});

describe("remainingAfter", () => {
    it("subtracts the typed amount", () => {
        expect(remainingAfter(85000, "12,5")).toBe(72500);
    });

    it("goes negative when the amount is more than what is left", () => {
        expect(remainingAfter(10000, "12")).toBe(-2000);
    });

    it("returns null for empty, invalid or zero amounts", () => {
        expect(remainingAfter(85000, "")).toBeNull();
        expect(remainingAfter(85000, "abc")).toBeNull();
        expect(remainingAfter(85000, "0")).toBeNull();
    });
});

describe("recentNotes", () => {
    const list = [
        { id: "1", envelopeId: "food", amount: 1000, date: "2026-12-01", note: "Bread" },
        { id: "2", envelopeId: "food", amount: 1000, date: "2026-12-05", note: "Market" },
        { id: "3", envelopeId: "food", amount: 1000, date: "2026-12-09", note: "Bread" },
        { id: "4", envelopeId: "food", amount: 1000, date: "2026-12-10" },
        { id: "5", envelopeId: "transport", amount: 1000, date: "2026-12-11", note: "Taxi" },
    ];

    it("returns different notes of one envelope, newest first", () => {
        expect(recentNotes(list, "food")).toEqual(["Bread", "Market"]);
    });

    it("respects the limit and ignores other envelopes", () => {
        expect(recentNotes(list, "food", 1)).toEqual(["Bread"]);
        expect(recentNotes(list, "transport")).toEqual(["Taxi"]);
        expect(recentNotes(list, "none")).toEqual([]);
    });
});
