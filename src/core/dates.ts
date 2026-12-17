// Date labels for the screens. Pure TypeScript: no React, no Expo.

import { activeLang, capitalize, Lang, monthName, monthShort, trIn, weekdayName } from "../i18n";
import { addDays, daysInMonth } from "./envelopes";

/** "2026-12" -> "December 2026" (French: "Décembre 2026"). `lang` defaults to the current language. */
export function monthTitle(month: string, lang: Lang = activeLang()): string {
    const [year, m] = month.split("-");
    return `${capitalize(monthName(lang, Number(m)))} ${year}`;
}

/** "2026-12-15" -> "15 December" (French: "15 décembre") */
export function dayTitle(iso: string, lang: Lang = activeLang()): string {
    const [, m, d] = iso.split("-");
    return `${Number(d)} ${monthName(lang, Number(m))}`;
}

/** Days after today until the month ends. "2026-12-13" -> 18 */
export function daysLeftInMonth(iso: string): number {
    const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
    return daysInMonth(year, month) - day;
}

/** "Today, 15 Dec", "Yesterday, 14 Dec", otherwise "Wednesday, 9 Dec". */
export function expenseDateLabel(iso: string, todayIso: string, lang: Lang = activeLang()): string {
    const [, m, d] = iso.split("-");
    const short = `${Number(d)} ${monthShort(lang, Number(m))}`;
    if (iso === todayIso) return `${trIn(lang, "date.today")}, ${short}`;
    if (iso === addDays(todayIso, -1)) return `${trIn(lang, "date.yesterday")}, ${short}`;
    const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
    return `${capitalize(weekdayName(lang, new Date(Date.UTC(year, month - 1, day)).getUTCDay()))}, ${short}`;
}

/** What you can spend each day for the rest of the month, today included. Never below zero. */
export function perDayLeft(remaining: number, todayIso: string): number {
    if (remaining <= 0) return 0;
    return Math.floor(remaining / (daysLeftInMonth(todayIso) + 1));
}
