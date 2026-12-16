// Money core. All amounts are integer millimes (1 TND = 1000 millimes).
// Pure TypeScript: no React, no Expo, no floats.

const INPUT_RE = /^([+-])?(\d*)(?:[.,](\d{1,3}))?$/;

function assertMillimes(value: number): void {
    if (!Number.isSafeInteger(value)) {
        throw new RangeError(`Expected an integer number of millimes, got ${value}`);
    }
}

/** "12.500" | "12,5" | "12" | "-3.2" -> integer millimes. Throws on invalid input. */
export function toMillimes(input: string): number {
    const text = input.trim();
    const match = INPUT_RE.exec(text);
    if (!match || (match[2] === "" && match[3] === undefined)) {
        throw new Error(`Invalid amount: "${input}"`);
    }
    const [, sign, whole, fraction = ""] = match;
    const millimes = Number(whole || "0") * 1000 + Number(fraction.padEnd(3, "0"));
    assertMillimes(millimes);
    return sign === "-" ? -millimes : millimes;
}

/** 12500 -> "12,500 TND" (always 3 decimals, comma as decimal separator). */
export function formatTND(millimes: number): string {
    assertMillimes(millimes);
    const abs = Math.abs(millimes);
    const dinars = Math.floor(abs / 1000);
    const rest = String(abs % 1000).padStart(3, "0");
    return `${millimes < 0 ? "-" : ""}${dinars},${rest} TND`;
}

export function add(a: number, b: number): number {
    assertMillimes(a);
    assertMillimes(b);
    return a + b;
}

export function subtract(a: number, b: number): number {
    assertMillimes(a);
    assertMillimes(b);
    return a - b;
}

export function sum(values: readonly number[]): number {
    return values.reduce(add, 0);
}

/** 311000 -> "311.000" (dot separator, 3 decimals, no unit). For big numbers where the unit is shown next to them. */
export function formatPlain(millimes: number): string {
    return formatTND(millimes).replace(/ TND$/, "").replace(",", ".");
}
