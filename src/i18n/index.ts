// Translations (step V7). Pure TypeScript: no React, no Expo.
//
// Every text the person reads lives in en.ts and fr.ts under one key. The English file is the source of truth:
// the French file must have exactly the same keys, and a test checks that.
// `{name}` in a text is replaced by the value passed under that name.

import { en } from "./en";
import { fr } from "./fr";

export type Lang = "en" | "fr";
export type LangPref = "system" | Lang;
export type MessageKey = keyof typeof en;
export type Params = Record<string, string | number>;

export const LANGUAGES: readonly { code: Lang; name: string }[] = [
    { code: "en", name: "English" },
    { code: "fr", name: "Français" },
];

export const LANG_PREFERENCES: readonly LangPref[] = ["system", "en", "fr"];

const MESSAGES: Record<Lang, Record<MessageKey, string>> = { en, fr };

/** Anything that is not a known choice (an old app, a hand-edited value) becomes "system". */
export function parseLangPref(value: unknown): LangPref {
    return LANG_PREFERENCES.find((l) => l === value) ?? "system";
}

/** "fr-TN" -> "fr". Everything that is not French is English. */
export function langOfLocale(locale: string | null | undefined): Lang {
    return (locale ?? "").toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function resolveLang(pref: LangPref, deviceLocale: string | null | undefined): Lang {
    return pref === "system" ? langOfLocale(deviceLocale) : pref;
}

/** The text for a key in one language, with the {names} filled in. */
export function trIn(lang: Lang, key: MessageKey, params?: Params): string {
    const text = MESSAGES[lang][key];
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

let active: Lang = "en";

/** Set by the language store whenever the choice changes. */
export function setActiveLang(lang: Lang): void {
    active = lang;
}

export function activeLang(): Lang {
    return active;
}

/** The text in the current language. For code that runs when something happens (a tap, a save). Screens use useT. */
export function tr(key: MessageKey, params?: Params): string {
    return trIn(active, key, params);
}

const MONTHS: Record<Lang, readonly string[]> = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
};
const MONTHS_SHORT: Record<Lang, readonly string[]> = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
};
const WEEKDAYS: Record<Lang, readonly string[]> = {
    en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
};

export const monthName = (lang: Lang, month: number): string => MONTHS[lang][month - 1] ?? "";
export const monthShort = (lang: Lang, month: number): string => MONTHS_SHORT[lang][month - 1] ?? "";
export const weekdayName = (lang: Lang, day: number): string => WEEKDAYS[lang][day] ?? "";

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The stores, the API and the account code give their messages in English. This turns the ones we know into
 * the current language and leaves any other message (a database message, say) as it is.
 */
export function localizeError(message: string, lang: Lang = active): string {
    const key = (Object.keys(en) as MessageKey[]).find((k) => k.startsWith("err.") && en[k] === message);
    return key ? trIn(lang, key) : message;
}

export function findLanguage(code: Lang): { code: Lang; name: string } {
    return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
}
