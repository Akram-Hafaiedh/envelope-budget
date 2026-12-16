import { initialOf, parseTheme, shownName, validateDisplayName } from "./profile";

describe("parseTheme", () => {
    it("keeps the three known themes", () => {
        expect(parseTheme("light")).toBe("light");
        expect(parseTheme("dark")).toBe("dark");
        expect(parseTheme("system")).toBe("system");
    });

    it("falls back to system for anything else", () => {
        expect(parseTheme("blue")).toBe("system");
        expect(parseTheme(null)).toBe("system");
        expect(parseTheme(undefined)).toBe("system");
        expect(parseTheme(3)).toBe("system");
    });
});

describe("validateDisplayName", () => {
    it("trims and tidies spaces", () => {
        expect(validateDisplayName("  Akram   H  ")).toEqual({ ok: true, name: "Akram H" });
    });

    it("allows an empty name", () => {
        expect(validateDisplayName("   ")).toEqual({ ok: true, name: "" });
    });

    it("refuses a very long name", () => {
        expect(validateDisplayName("a".repeat(41)).ok).toBe(false);
        expect(validateDisplayName("a".repeat(40)).ok).toBe(true);
    });
});

describe("shownName and initialOf", () => {
    it("prefers the display name", () => {
        expect(shownName(" Akram ", "x@y.com")).toBe("Akram");
    });

    it("falls back to the start of the email, then to You", () => {
        expect(shownName("", "akram@example.com")).toBe("akram");
        expect(shownName("", null)).toBe("You");
        expect(shownName("", "@broken")).toBe("You");
    });

    it("takes the first letter in capitals", () => {
        expect(initialOf("akram")).toBe("A");
        expect(initialOf("  émile")).toBe("É");
        expect(initialOf("")).toBe("?");
    });
});
