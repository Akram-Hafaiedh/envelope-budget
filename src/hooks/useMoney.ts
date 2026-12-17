import { useMemo } from "react";

import { formatMoney, formatPlain } from "../core/money";
import { useProfile } from "./useProfile";

export type Money = {
    /** "TND", "EUR": the code shown next to amounts. */
    code: string;
    /** 12500 -> "12.500" (TND) or "12.50" (EUR). */
    plain: (millimes: number) => string;
    /** 12500 -> "12,500 TND" or "12,50 EUR". */
    format: (millimes: number) => string;
};

/**
 * How to show money in the person's currency. Screens must get their amount text from here, not from the
 * plain functions: the app's React Compiler would otherwise keep showing old text after the currency changes,
 * because the function arguments are the same. The returned object changes with the currency.
 */
export function useMoney(): Money {
    const { currency } = useProfile();
    // The currency is passed in explicitly, so the code and the amounts always come from the same value.
    // New functions for each currency, on purpose: the compiler caches by function identity.
    return useMemo(
        () => ({
            code: currency,
            plain: (millimes: number) => formatPlain(millimes, currency),
            format: (millimes: number) => formatMoney(millimes, currency),
        }),
        [currency],
    );
}
