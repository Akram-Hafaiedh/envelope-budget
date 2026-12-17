// Currencies the person can pick (step V6). Pure TypeScript: no React, no Expo.
//
// Amounts are always stored as thousandths of the main unit (12.500 = 12500), whatever the currency.
// A currency with 2 decimals simply shows and accepts two of those three. Picking another currency only
// changes the label and the decimals: it never converts anything.

export type Currency = { code: string; name: string; decimals: 2 | 3 };

export const CURRENCIES: readonly Currency[] = [
    { code: "TND", name: "Tunisian dinar", decimals: 3 },
    { code: "EUR", name: "Euro", decimals: 2 },
    { code: "USD", name: "US dollar", decimals: 2 },
    { code: "GBP", name: "British pound", decimals: 2 },
    { code: "MAD", name: "Moroccan dirham", decimals: 2 },
    { code: "DZD", name: "Algerian dinar", decimals: 2 },
    { code: "LYD", name: "Libyan dinar", decimals: 3 },
    { code: "EGP", name: "Egyptian pound", decimals: 2 },
    { code: "SAR", name: "Saudi riyal", decimals: 2 },
    { code: "AED", name: "UAE dirham", decimals: 2 },
    { code: "CAD", name: "Canadian dollar", decimals: 2 },
    { code: "CHF", name: "Swiss franc", decimals: 2 },
];

export const DEFAULT_CURRENCY = "TND";

export function findCurrency(code: string): Currency | undefined {
    return CURRENCIES.find((c) => c.code === code);
}

/** Anything that is not a known code (an old app, a hand-edited row) becomes TND. */
export function parseCurrency(value: unknown): string {
    return typeof value === "string" && findCurrency(value) ? value : DEFAULT_CURRENCY;
}

let active: Currency = findCurrency(DEFAULT_CURRENCY) as Currency;

/** Set by the profile store whenever the person's currency changes. */
export function setActiveCurrency(code: string): void {
    active = findCurrency(code) ?? (findCurrency(DEFAULT_CURRENCY) as Currency);
}

export function activeCurrency(): Currency {
    return active;
}

/** "TND", "EUR": the code shown next to amounts. */
export function currencyCode(): string {
    return active.code;
}

/** "450 or 12.500", "450 or 12.50": examples for error messages. */
export function exampleAmounts(): string {
    return active.decimals === 3 ? "450 or 12.500" : "450 or 12.50";
}

/** "1800 or 1800.500", "1800 or 1800.50": bigger examples for the income field. */
export function incomeExampleAmounts(): string {
    return active.decimals === 3 ? "1800 or 1800.500" : "1800 or 1800.50";
}
