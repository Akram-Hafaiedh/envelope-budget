import { amountToText, assignmentNote, envelopeIdFor, validateEnvelopeForm, validateIncome } from "./envelopeForm";
import type { Envelope } from "./envelopes";
import { toMillimes } from "./money";

const existing = [
    { id: "rent", name: "Rent", budgeted: 450000 },
    { id: "fun", name: "Fun", budgeted: 100000 },
];

describe("validateEnvelopeForm", () => {
    it("accepts a name and an amount, trimming and collapsing spaces", () => {
        expect(validateEnvelopeForm({ name: "  Phone   bill ", budget: "25,5" }, existing, null)).toEqual({
            ok: true,
            values: { name: "Phone bill", budgeted: 25500 },
        });
    });

    it("allows a budget of zero", () => {
        expect(validateEnvelopeForm({ name: "Gifts", budget: "0" }, existing, null)).toMatchObject({ ok: true });
    });

    it("rejects an empty or too long name", () => {
        expect(validateEnvelopeForm({ name: "  ", budget: "1" }, existing, null)).toEqual({
            ok: false,
            errors: { name: "Give the envelope a name" },
        });
        const long = validateEnvelopeForm({ name: "x".repeat(41), budget: "1" }, existing, null);
        expect(long.ok).toBe(false);
    });

    it("rejects a name that another envelope already has, ignoring case", () => {
        const r = validateEnvelopeForm({ name: "rent", budget: "1" }, existing, null);
        expect(r).toMatchObject({ ok: false, errors: { name: "You already have an envelope with this name" } });
    });

    it("lets an envelope keep its own name when editing", () => {
        expect(validateEnvelopeForm({ name: "Rent", budget: "500" }, existing, "rent")).toMatchObject({ ok: true });
    });

    it("rejects a missing, invalid or negative budget", () => {
        for (const budget of ["", "abc", "-5", "1.2345"]) {
            const r = validateEnvelopeForm({ name: "Gifts", budget }, existing, null);
            expect(r.ok).toBe(false);
            if (!r.ok) expect(r.errors.budget).toBeDefined();
        }
    });

    it("reports both errors together", () => {
        const r = validateEnvelopeForm({ name: "", budget: "x" }, existing, null);
        expect(r).toMatchObject({ ok: false });
        if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["budget", "name"]);
    });
});

describe("validateIncome", () => {
    it("accepts zero and positive amounts", () => {
        expect(validateIncome("1800")).toEqual({ ok: true, income: 1800000 });
        expect(validateIncome(" 0 ")).toEqual({ ok: true, income: 0 });
    });
    it("rejects negative and invalid text", () => {
        expect(validateIncome("-1")).toMatchObject({ ok: false });
        expect(validateIncome("")).toMatchObject({ ok: false });
        expect(validateIncome("abc")).toMatchObject({ ok: false });
    });
});

describe("envelopeIdFor", () => {
    it("makes a readable id from the name", () => {
        expect(envelopeIdFor("Phone bill", existing)).toBe("phone-bill");
        expect(envelopeIdFor("Café & Snacks!", existing)).toBe("cafe-snacks");
    });
    it("adds a number when the id is taken", () => {
        expect(envelopeIdFor("Rent", existing)).toBe("rent-2");
        expect(envelopeIdFor("Rent", [...existing, { id: "rent-2", name: "Rent 2", budgeted: 0 }])).toBe("rent-3");
    });
    it("falls back when the name has no letters or digits", () => {
        expect(envelopeIdFor("إيجار", existing)).toBe("envelope");
        expect(envelopeIdFor("إيجار", [{ id: "envelope", name: "x", budgeted: 0 }])).toBe("envelope-2");
    });
});

describe("amountToText", () => {
    it("writes millimes in a form the money parser reads back", () => {
        for (const m of [0, 5, 12500, 450000, 1234567]) expect(toMillimes(amountToText(m))).toBe(m);
        expect(amountToText(450000)).toBe("450.000");
    });
});

describe("assignmentNote", () => {
    const list: Envelope[] = [
        { id: "rent", name: "Rent", budgeted: 450000 },
        { id: "food", name: "Food", budgeted: 300000 },
    ];

    it("shows what is left after a new envelope", () => {
        expect(assignmentNote(1000000, list, null, "40")).toEqual({
            text: "210.000 TND left to assign from your income",
            over: false,
        });
    });

    it("shows how an edit changes the budget", () => {
        expect(assignmentNote(1000000, list, "food", "350")).toEqual({
            text: "50.000 more than now. 200.000 TND left to assign.",
            over: false,
        });
        expect(assignmentNote(1000000, list, "food", "250").text).toBe("50.000 less than now. 300.000 TND left to assign.");
    });

    it("does not count the edited envelope twice when the budget is unchanged", () => {
        expect(assignmentNote(1000000, list, "food", "300.000").text).toBe("250.000 TND left to assign from your income");
    });

    it("warns when the envelopes would add up to more than the income", () => {
        expect(assignmentNote(1000000, list, null, "300")).toEqual({ text: "50.000 TND more than your income", over: true });
    });

    it("shows what is available while the field is empty", () => {
        expect(assignmentNote(1000000, list, null, "").text).toBe("250.000 TND available to assign");
    });
});

describe("carry-over switch in the envelope form", () => {
    it("is passed through when given and left out when not", () => {
        expect(validateEnvelopeForm({ name: "Fun", budget: "10", carryOver: true }, [], null)).toEqual({
            ok: true,
            values: { name: "Fun", budgeted: 10000, carryOver: true },
        });
        expect(validateEnvelopeForm({ name: "Fun", budget: "10" }, [], null)).toEqual({ ok: true, values: { name: "Fun", budgeted: 10000 } });
    });
});
