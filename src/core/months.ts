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

/** "2026-01" -> "2025-12". Throws on anything that is not "YYYY-MM". */
export function previousMonth(month: string): string {
    const match = /^(\d{4})-(\d{2})$/.exec(month);
    const m = match ? Number(match[2]) : 0;
    if (!match || m < 1 || m > 12) throw new Error(`Invalid month: "${month}" (expected YYYY-MM)`);
    const year = Number(match[1]);
    return m === 1 ? `${year - 1}-12` : `${year}-${String(m - 1).padStart(2, "0")}`;
}

/** Any valid "YYYY-MM" can be viewed: the past to remember, the future to plan. */
export function canViewMonth(month: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

/**
 * The date the screens treat as "today" while looking at `month`: the real day in the current month,
 * the last day of a past month (so it is fully elapsed, no pace alerts), the first day of a later month.
 */
export function asOfDate(month: string, realToday: string): string {
    const realMonth = realToday.slice(0, 7);
    if (month === realMonth) return realToday;
    if (month > realMonth) return `${month}-01`;
    return `${lastDayOf(month)}`;
}

/** Last day of `month`, as "YYYY-MM-DD". */
function lastDayOf(month: string): string {
    const [year, m] = month.split("-").map(Number) as [number, number];
    const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
    return `${month}-${String(last).padStart(2, "0")}`;
}


