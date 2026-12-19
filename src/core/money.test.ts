import { setActiveLang } from "../i18n";
import { LANG_FORMATS } from "./numberFormat";
import { setActiveCurrency } from "./currency";
import { amountToText } from "./envelopeForm";
import { add, formatMoney, formatPlain, formatTND, subtract, sum, toMillimes } from "./money";

describe("toMillimes", () => {
    it.each([
        ["12.500", 12500],
        ["12,5", 12500],
        ["12", 12000],
        ["12.5", 12500],
        ["0.001", 1],
        [".5", 500],
        ["  4.200 ", 4200],
        ["-3.2", -3200],
        ["+7", 7000],
        ["1,000.50", 1000500], // en grouping: comma is thousands, dot is decimal
        ["1.000,50", 1000500], // fr grouping: dot is thousands, comma is decimal
        ["1 000,50", 1000500], // space grouping
        ["1 000,50", 1000500], // no-break space grouping
    ])("parses %j as %i", (input, expected) => {
        expect(toMillimes(input)).toBe(expected);
    });

    it.each(["", "   ", "abc", "1.2345", "1.2.3", "12 TND", ".", "-", "1,2,3", "1 2 3,4,5"])(
        "rejects %j",
        (input) => {
            expect(() => toMillimes(input)).toThrow();
        },
    );
});

describe("formatTND", () => {
    it.each([
        [12500, "12,500 TND"],
        [0, "0,000 TND"],
        [5, "0,005 TND"],
        [1000, "1,000 TND"],
        [-3200, "-3,200 TND"],
        [1234567, "1234,567 TND"],
    ])("formats %i as %j", (millimes, expected) => {
        expect(formatTND(millimes)).toBe(expected);
    });

    it("rejects non-integers", () => {
        expect(() => formatTND(12.5)).toThrow(RangeError);
        expect(() => formatTND(NaN)).toThrow(RangeError);
    });

    it("round-trips with toMillimes", () => {
        expect(toMillimes(formatTND(12500).replace(" TND", ""))).toBe(12500);
    });
});

describe("add / subtract / sum", () => {
    it("adds and subtracts integer millimes without float drift", () => {
        expect(add(toMillimes("0.1"), toMillimes("0.2"))).toBe(300);
        expect(subtract(toMillimes("10"), toMillimes("0.001"))).toBe(9999);
        expect(subtract(1000, 2500)).toBe(-1500);
    });

    it("sums a list, and an empty list is zero", () => {
        expect(sum([1000, 2500, -500])).toBe(3000);
        expect(sum([])).toBe(0);
    });

    it("rejects non-integer inputs", () => {
        expect(() => add(1.5, 1)).toThrow(RangeError);
        expect(() => sum([1, 2.5])).toThrow(RangeError);
    });
});

describe("formatPlain", () => {
    it("groups the whole part, trims trailing zeros on 3-decimal currencies, and uses the language's decimal separator", () => {
        expect(formatPlain(311000)).toBe("311"); // 311.000 trims to "311"
        expect(formatPlain(12500)).toBe("12.5"); // 12.500 trims to "12.5"
        expect(formatPlain(12550)).toBe("12.55"); // 12.550 trims one zero
        expect(formatPlain(5)).toBe("0.005"); // nothing to trim
        expect(formatPlain(1234567)).toBe("1,234.567"); // en grouping
        expect(formatPlain(1234567, undefined, LANG_FORMATS.fr)).toBe("1 234,567"); // custom format wins over the default; the space is a no-break space
    });

    it("keeps the minus sign", () => {
        expect(formatPlain(-12000)).toBe("-12");
        expect(formatPlain(-1234567, undefined, LANG_FORMATS.fr)).toBe("-1 234,567");
    });
});

describe("another currency (step V6)", () => {
    afterEach(() => setActiveCurrency("TND"));

    it("TND keeps 3 decimals of precision but trims trailing zeros when showing", () => {
        expect(formatMoney(12500)).toBe("12.5 TND");
        expect(formatMoney(12550)).toBe("12.55 TND");
        expect(formatMoney(5)).toBe("0.005 TND");
        expect(formatPlain(311000)).toBe("311");
        expect(amountToText(450000)).toBe("450");
    });

    it("EUR shows 2 decimals, rounding the third half away from zero", () => {
        setActiveCurrency("EUR");
        expect(formatMoney(12500)).toBe("12.50 EUR");
        expect(formatPlain(311000)).toBe("311.00");
        expect(formatPlain(12505)).toBe("12.51");
        expect(formatPlain(12504)).toBe("12.50");
        expect(formatPlain(-12505)).toBe("-12.51");
        expect(formatPlain(-4)).toBe("0.00");
        expect(amountToText(450000)).toBe("450.00");
    });

    it("EUR accepts at most 2 decimals when typing", () => {
        setActiveCurrency("EUR");
        expect(toMillimes("12.5")).toBe(12500);
        expect(toMillimes("12,50")).toBe(12500);
        expect(() => toMillimes("12.505")).toThrow();
    });

    it("LYD has 3 decimals like TND, and an unknown code falls back to TND", () => {
        setActiveCurrency("LYD");
        expect(formatMoney(12500)).toBe("12.5 LYD");
        setActiveCurrency("???");
        expect(formatMoney(12500)).toBe("12.5 TND");
    });
});

describe("money in French (step V7 separators)", () => {
    beforeEach(() => setActiveLang("fr"));
    afterEach(() => setActiveLang("en"));

    it("uses a space for thousands and a comma for decimals", () => {
        expect(formatPlain(1234567)).toBe("1 234,567");
        expect(formatMoney(1234567)).toBe("1 234,567 TND");
        expect(formatMoney(12500)).toBe("12,5 TND");
    });

    it("reads grouped input back the same way", () => {
        expect(toMillimes("1 234,567")).toBe(1234567);
        expect(toMillimes(amountToText(1234567))).toBe(1234567);
    });
});
