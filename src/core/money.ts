// Money core. All amounts are integer millimes (1 TND = 1000 millimes).
// Pure TypeScript: no React, no Expo, no floats.

import { activeCurrency, Currency, findCurrency } from "./currency";

const INPUT_RE = /^([+-])?(\d*)(?:[.,](\d{1,3}))?$/;

function assertMillimes(value: number): void {
    if (!Number.isSafeInteger(value)) {
        throw new RangeError(`Expected an integer number of millimes, got ${value}`);
    }
}

/** "12.500" | "12,5" | "12" | "-3.2" -> integer millimes. Throws on invalid input, or on more decimals than the currency has. */
export function toMillimes(input: string): number {
    const text = input.trim();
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

/** 311000 -> "311.000" for TND, "311.00" for EUR. Dot separator, no unit, rounded to the currency's decimals. */
export function formatPlain(millimes: number, code?: string): string {
    const { negative, whole, fraction } = split(millimes, (code ? findCurrency(code) : undefined) ?? activeCurrency());
    return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/** 12500 -> "12,500 TND" or "12,50 EUR": comma separator and the code of the chosen currency. */
export function formatMoney(millimes: number, code?: string): string {
    const currency = (code ? findCurrency(code) : undefined) ?? activeCurrency();
    return `${formatPlain(millimes, currency.code).replace(".", ",")} ${currency.code}`;
}

