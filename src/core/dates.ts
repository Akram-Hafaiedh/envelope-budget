// Date labels for the screens. Pure TypeScript: no React, no Expo.

import { addDays, daysInMonth } from "./envelopes";

const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

/** "2026-12" -> "December 2026" */
export function monthTitle(month: string): string {
    const [year, m] = month.split("-");
    return `${MONTHS[Number(m) - 1]} ${year}`;
}

/** "2026-12-15" -> "15 December" */
export function dayTitle(iso: string): string {
    const [, m, d] = iso.split("-");
    return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}

/** Days after today until the month ends. "2026-12-13" -> 18 */
export function daysLeftInMonth(iso: string): number {
    const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
    return daysInMonth(year, month) - day;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Today, 15 Dec", "Yesterday, 14 Dec", otherwise "Wednesday, 9 Dec". */
export function expenseDateLabel(iso: string, todayIso: string): string {
    const [, m, d] = iso.split("-");
    const short = `${Number(d)} ${MONTHS_SHORT[Number(m) - 1]}`;
    if (iso === todayIso) return `Today, ${short}`;
    if (iso === addDays(todayIso, -1)) return `Yesterday, ${short}`;
    const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
    return `${WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]}, ${short}`;
}

/** What you can spend each day for the rest of the month, today included. Never below zero. */
export function perDayLeft(remaining: number, todayIso: string): number {
    if (remaining <= 0) return 0;
    return Math.floor(remaining / (daysLeftInMonth(todayIso) + 1));
}
