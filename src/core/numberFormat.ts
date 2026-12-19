// Number format preference (money separators and trailing zeros). Pure TypeScript: no React, no Expo.
//
// The default follows the language (en "1,234.567", fr "1 234,567"); the person can override it on
// the number-format screen. `null` means "same as the language". The active value is module state,
// set by the number-format store, like the active currency and language.

import { activeLang, Lang } from "../i18n";

export type NumberFormat = {
    /** Thousands separator: "" for none, " " for a space, or one of , . ' */
    group: string;
    /** Decimal separator: "." or ",". */
    decimal: string;
    /** Drop trailing zeros on 3-decimal currencies: "12.500" shows as "12.5". */
    trim: boolean;
};

export const GROUP_OPTIONS: readonly string[] = ["", " ", ",", ".", "'"];
export const DECIMAL_OPTIONS: readonly string[] = [".", ","];

export const LANG_FORMATS: Record<Lang, NumberFormat> = {
    en: { group: ",", decimal: ".", trim: true },
    fr: { group: " ", decimal: ",", trim: true },
};

export function formatForLang(lang: Lang): NumberFormat {
    return LANG_FORMATS[lang];
}

/** The saved text, or null for "same as the language" and for anything that is not a valid format. */
export function parseNumberFormat(value: unknown): NumberFormat | null {
    if (typeof value !== "string" || value === "default") return null;
    try {
        const p = JSON.parse(value) as Partial<NumberFormat>;
        if (
            typeof p.group === "string" &&
            GROUP_OPTIONS.includes(p.group) &&
            typeof p.decimal === "string" &&
            DECIMAL_OPTIONS.includes(p.decimal) &&
            typeof p.trim === "boolean" &&
            // The same character cannot be both separators, or "1.234.567" is unreadable.
            (p.group === "" || p.group !== p.decimal)
        ) {
            return { group: p.group, decimal: p.decimal, trim: p.trim };
        }
    } catch {
        // not JSON: fall through
    }
    return null;
}

let custom: NumberFormat | null = null;

/** Set by the number-format store whenever the choice changes. Null follows the language. */
export function setActiveNumberFormat(format: NumberFormat | null): void {
    custom = format;
}

/** The format amounts are shown in right now. */
export function activeNumberFormat(): NumberFormat {
    return custom ?? LANG_FORMATS[activeLang()];
}
