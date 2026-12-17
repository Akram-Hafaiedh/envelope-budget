// The language the app shows (step V7). A setting of this phone, not of the account:
// it works before anyone signs in, so the sign-in screen can be switched too.
// "system" follows the phone's language. Screens read it through useT.

import { Lang, LangPref, parseLangPref, resolveLang, setActiveLang } from "../i18n";

export interface KeyValueStorage {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
}

export interface LanguageState {
    preference: LangPref;
    /** What is really shown: the preference, or the phone's language when it is "system". */
    lang: Lang;
    /** The saved choice has been read, so the first screen already has the right language. */
    hydrated: boolean;
}

const KEY = "language";

/** The phone's language tag, such as "fr-TN". Works on the phone and on the web. */
export function deviceLocale(): string | null {
    try {
        return Intl.DateTimeFormat().resolvedOptions().locale;
    } catch {
        return null;
    }
}

let locale: string | null = deviceLocale();
let storage: KeyValueStorage | null = null;
let state: LanguageState = { preference: "system", lang: resolveLang("system", locale), hydrated: false };
const listeners = new Set<() => void>();

function set(preference: LangPref, hydrated: boolean): void {
    state = { preference, lang: resolveLang(preference, locale), hydrated };
    setActiveLang(state.lang); // texts built when something happens use the same language
    listeners.forEach((l) => l());
}

export function getLanguageState(): LanguageState {
    return state;
}

export function subscribeLanguage(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** App start: read the saved choice. */
export async function hydrateLanguage(store: KeyValueStorage, phoneLocale: string | null = deviceLocale()): Promise<void> {
    storage = store;
    locale = phoneLocale;
    let saved: LangPref = "system";
    try {
        saved = parseLangPref(await store.getItem(KEY));
    } catch {
        // no saved choice: follow the phone
    }
    set(saved, true);
}

/** Changes the language straight away and remembers it on this phone. */
export async function setLanguagePreference(preference: LangPref): Promise<void> {
    set(preference, true);
    try {
        await storage?.setItem(KEY, preference);
    } catch {
        // The choice still applies until the app closes.
    }
}

/** For tests. */
export function resetLanguageStore(phoneLocale: string | null = "en-US"): void {
    storage = null;
    locale = phoneLocale;
    state = { preference: "system", lang: resolveLang("system", locale), hydrated: false };
    setActiveLang(state.lang);
    listeners.clear();
}
