import { envelopeFromRow, expenseFromRow } from "./rows";

describe("row mapping", () => {
    it("maps an envelope row and ignores extra columns", () => {
        const row = { id: "rent", name: "Rent", budgeted: 450000, user_id: "u1", created_at: "2026-12-01T00:00:00Z" };
        expect(envelopeFromRow(row)).toEqual({ id: "rent", name: "Rent", budgeted: 450000 });
    });

    it("maps an expense row to camelCase and keeps the note", () => {
        const row = { id: "x1", envelope_id: "fun", amount: 12500, date: "2026-12-13", note: "cinema", user_id: "u1" };
        expect(expenseFromRow(row)).toEqual({ id: "x1", envelopeId: "fun", amount: 12500, date: "2026-12-13", note: "cinema" });
    });

    it("leaves the note out when the database has null or an empty string", () => {
        for (const note of [null, ""]) {
            const e = expenseFromRow({ id: "x1", envelope_id: "fun", amount: 1, date: "2026-12-13", note });
            expect(e).not.toHaveProperty("note");
        }
    });

    it("keeps refunds negative", () => {
        expect(expenseFromRow({ id: "x", envelope_id: "e", amount: -5000, date: "2026-12-01", note: null }).amount).toBe(-5000);
    });
});

describe("carry-over columns", () => {
    it("reads the switch only when both columns agree", () => {
        const base = { id: "fun", name: "Fun", budgeted: 1 };
        expect(envelopeFromRow({ ...base, carry_over: true, carry_from: "2026-10" })).toEqual({ ...base, carryOver: true, carryFrom: "2026-10" });
        expect(envelopeFromRow({ ...base, carry_over: false, carry_from: null })).toEqual(base);
        expect(envelopeFromRow({ ...base, carry_over: true, carry_from: null })).toEqual(base);
    });
});
