import { envelopeLook } from "./envelopeLook";

describe("envelopeLook", () => {
    it("picks the icon from words in the name", () => {
        expect(envelopeLook("Groceries").icon).toBe("cart");
        expect(envelopeLook("Eating out").icon).toBe("fork");
        expect(envelopeLook("Transport").icon).toBe("bus");
        expect(envelopeLook("Rent").icon).toBe("home");
        expect(envelopeLook("Phone bill").icon).toBe("phone");
        expect(envelopeLook("Fun").icon).toBe("sparkle");
        expect(envelopeLook("Savings").icon).toBe("coins");
    });

    it("ignores case and punctuation", () => {
        expect(envelopeLook("  GROCERIES!! ").icon).toBe("cart");
    });

    it("only matches the start of a word", () => {
        expect(envelopeLook("Parent gifts").icon).not.toBe("home");
    });

    it("gives unknown names the plain envelope and a stable colour", () => {
        const first = envelopeLook("Zebra fund");
        expect(first.icon).toBe("envelope");
        expect(envelopeLook("zebra FUND")).toEqual(first);
    });
});

describe("envelopeLook whole words", () => {
    it("does not match a short keyword inside a longer word", () => {
        expect(envelopeLook("Fund").icon).toBe("envelope");
        expect(envelopeLook("Carpet").icon).toBe("envelope");
    });

    it("still matches word stems", () => {
        expect(envelopeLook("Gifts").icon).toBe("sparkle");
        expect(envelopeLook("Phone bill").icon).toBe("phone");
        expect(envelopeLook("Electricity").icon).toBe("bolt");
    });
});
