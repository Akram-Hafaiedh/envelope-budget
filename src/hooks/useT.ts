import { useMemo, useSyncExternalStore } from "react";

import { Lang, MessageKey, Params, trIn } from "../i18n";
import { getLanguageState, LanguageState, subscribeLanguage } from "../lib/languageStore";

export type Translate = (key: MessageKey, params?: Params) => string;

export function useLanguage(): LanguageState {
    return useSyncExternalStore(subscribeLanguage, getLanguageState, getLanguageState);
}

/**
 * The text function for screens, and the language to pass to the date helpers.
 * `t` is a new function for each language on purpose: the app's React Compiler caches by function identity,
 * so a screen that stays open (Home under Profile) shows the new language the moment it changes.
 */
export function useT(): { t: Translate; lang: Lang } {
    const { lang } = useLanguage();
    return useMemo(() => ({ t: (key, params) => trIn(lang, key, params), lang }), [lang]);
}
