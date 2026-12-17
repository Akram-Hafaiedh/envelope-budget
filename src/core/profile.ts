// What the person chooses to keep on their account (step V3). Pure TypeScript: no React, no Expo.

import { activeLang, Lang, tr, trIn } from "../i18n";
import { DEFAULT_CURRENCY } from "./currency";

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export interface Profile {
    /** What to call the person. May be empty. */
    displayName: string;
    /** "system" follows the phone's light or dark setting. */
    theme: ThemePreference;
    /** Code of the currency shown next to amounts (step V6), e.g. "TND". Only a label: nothing is converted. */
    currency: string;
}

export const DEFAULT_PROFILE: Profile = { displayName: "", theme: "system", currency: DEFAULT_CURRENCY };

export const MAX_DISPLAY_NAME_LENGTH = 40;

/** Anything that is not a known theme (an old app, a hand-edited row) becomes "system". */
export function parseTheme(value: unknown): ThemePreference {
    return THEME_PREFERENCES.find((t) => t === value) ?? "system";
}

export type DisplayNameResult = { ok: true; name: string } | { ok: false; error: string };

export function validateDisplayName(text: string): DisplayNameResult {
    const name = text.trim().replace(/\s+/g, " ");
    if (name.length > MAX_DISPLAY_NAME_LENGTH) {
        return { ok: false, error: tr("form.nameTooLong", { max: MAX_DISPLAY_NAME_LENGTH }) };
    }
    return { ok: true, name };
}

/** The name to show: the display name, otherwise the part of the email before the @, otherwise "You". */
export function shownName(displayName: string, email: string | null | undefined, lang: Lang = activeLang()): string {
    if (displayName.trim()) return displayName.trim();
    const local = email?.split("@")[0]?.trim();
    return local ? local : trIn(lang, "profile.you");
}

/** The letter in the round avatar. */
export function initialOf(name: string): string {
    const first = name.trim().charAt(0);
    return first ? first.toUpperCase() : "?";
}
