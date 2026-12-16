import { add, formatPlain, formatTND, subtract, sum, toMillimes } from "./money";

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
    ])("parses %j as %i", (input, expected) => {
        expect(toMillimes(input)).toBe(expected);
    });

    it.each(["", "   ", "abc", "1.2345", "1.2.3", "12 TND", ".", "-", "1,000.50"])(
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
    it("shows 3 decimals with a dot and no unit", () => {
        expect(formatPlain(311000)).toBe("311.000");
        expect(formatPlain(12500)).toBe("12.500");
        expect(formatPlain(5)).toBe("0.005");
    });

    it("keeps the minus sign", () => {
        expect(formatPlain(-12000)).toBe("-12.000");
    });
});
