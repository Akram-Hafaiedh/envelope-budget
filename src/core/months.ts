// Month and date helpers for syncing (step 4.2). Pure TypeScript: no React, no Expo.

/** "2026-12" -> "2027-01". Throws on anything that is not "YYYY-MM". */
export function nextMonth(month: string): string {
    const match = /^(\d{4})-(\d{2})$/.exec(month);
    const m = match ? Number(match[2]) : 0;
    if (!match || m < 1 || m > 12) throw new Error(`Invalid month: "${month}" (expected YYYY-MM)`);
    const year = Number(match[1]);
    return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
}

/** The calendar date on this device, as "YYYY-MM-DD". Uses local time, not UTC. */
export function toIsoDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
