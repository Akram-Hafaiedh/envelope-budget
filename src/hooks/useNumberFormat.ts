import { useMemo, useSyncExternalStore } from "react";

import { formatForLang, NumberFormat } from "../core/numberFormat";
import { getNumberFormatState, NumberFormatState, subscribeNumberFormat } from "../lib/numberFormatStore";
import { useLanguage } from "./useT";

export type NumberFormatInfo = NumberFormatState & {
    /** What amounts are shown in right now: the custom choice, or the language's format. */
    format: NumberFormat;
};

/**
 * The number format for screens. `format` is a stable object per choice, on purpose: the app's React
 * Compiler caches by identity, so screens re-render their amounts when the format changes.
 */
export function useNumberFormat(): NumberFormatInfo {
    const state = useSyncExternalStore(subscribeNumberFormat, getNumberFormatState, getNumberFormatState);
    const { lang } = useLanguage();
    const format = useMemo(() => state.custom ?? formatForLang(lang), [state.custom, lang]);
    return { ...state, format };
}
