// Date labels for the screens. Pure TypeScript: no React, no Expo.

import { daysInMonth } from "./envelopes";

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
