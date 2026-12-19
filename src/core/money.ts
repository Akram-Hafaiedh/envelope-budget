// Money core. All amounts are integer millimes (1 TND = 1000 millimes).
// Pure TypeScript: no React, no Expo, no floats.

import { activeCurrency, Currency, findCurrency } from "./currency";
import { activeNumberFormat, NumberFormat } from "./numberFormat";

const INPUT_RE = /^([+-])?(\d*)(?:[.,](\d{1,3}))?$/;

/** "1,234" or "1 234": the whole part with `group` as the separator every three digits. */
function groupWhole(whole: number, group: string): string {
    const digits = String(whole);
    let out = "";
    for (let i = 0; i < digits.length; i++) {
        if (i > 0 && (digits.length - i) % 3 === 0) out += group;
        out += digits[i];
    }
    return out;
}

/** Spaces and apostrophes are never part of an amount: they are either thousands separators or stray typing. */
const UNGROUP_RE = /[\s\u00A0\u202F']/g;

function assertMillimes(value: number): void {
    if (!Number.isSafeInteger(value)) {
        throw new RangeError(`Expected an integer number of millimes, got ${value}`);
    }
}

/** "12.500" | "12,5" | "12" | "-3.2" | "1 200,50" -> integer millimes. Throws on invalid input, or on more decimals than the currency has. */
export function toMillimes(input: string): number {
    let text = input.trim().replace(UNGROUP_RE, "");
    // Both separators present: the rightmost one is the decimal point, the other was grouping ("1,200.50", "1.200,50").
    const lastDot = text.lastIndexOf(".");
    const lastComma = text.lastIndexOf(",");
    if (lastDot !== -1 && lastComma !== -1) {
        text = text.split(lastDot > lastComma ? "," : ".").join("");
    }
    const match = INPUT_RE.exec(text);
    if (!match || (match[2] === "" && match[3] === undefined)) {
        throw new Error(`Invalid amount: "${input}"`);
    }
    const [, sign, whole, fraction = ""] = match;
    if (fraction.length > activeCurrency().decimals) {
        throw new Error(`Too many decimals for ${activeCurrency().code}: "${input}"`);
    }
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

/** The amount rounded to the currency's decimals, as whole units and a fraction text ("12", "50"). */
function split(millimes: number, currency: Currency): { negative: boolean; whole: number; fraction: string } {
    assertMillimes(millimes);
    const { decimals } = currency;
    const step = 10 ** (3 - decimals);
    const units = Math.round(Math.abs(millimes) / step); // in 1/10^decimals of the main unit
    const base = 10 ** decimals;
    return {
        negative: millimes < 0 && units > 0,
        whole: Math.floor(units / base),
        fraction: String(units % base).padStart(decimals, "0"),
    };
}

/** 311000 -> "311.5" (TND, en) or "311,5" (fr): grouped, rounded to the currency's decimals, no unit. */
export function formatPlain(millimes: number, code?: string, fmt: NumberFormat = activeNumberFormat()): string {
    const currency = (code ? findCurrency(code) : undefined) ?? activeCurrency();
    const { negative, whole, fraction } = split(millimes, currency);
    // 3-decimal currencies (the millime) drop trailing zeros when the format asks for it: "12.500" shows
    // as "12.5", "450.000" as "450". 2-decimal currencies keep their fixed decimals: "12.50" stays "12.50".
    const shown = fmt.trim && currency.decimals === 3 ? fraction.replace(/0+$/, "") : fraction;
    const decimalsText = shown ? `${fmt.decimal}${shown}` : "";
    // A plain space is a wrap point: "1 500,000" could break after the "1". Use a no-break space instead
    // (toMillimes strips it again, so typed/pasted text still parses).
    const group = fmt.group === " " ? "\u00A0" : fmt.group;
    return `${negative ? "-" : ""}${groupWhole(whole, group)}${decimalsText}`;
}

/** 12500 -> "12.5 TND" (en) or "12 500,00 EUR" (fr): the grouped amount and the code of the chosen currency. */
export function formatMoney(millimes: number, code?: string, fmt: NumberFormat = activeNumberFormat()): string {
    const currency = (code ? findCurrency(code) : undefined) ?? activeCurrency();
    return `${formatPlain(millimes, currency.code, fmt)} ${currency.code}`;
}

