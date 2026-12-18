// Envelope math (Phase 1). Pure TypeScript: no React, no Expo.
// Money is always integer millimes. Dates are ISO strings: "YYYY-MM-DD".
// Percentages are whole numbers (rounded down), so there are no floats.

import { subtract, sum } from "./money";

export interface Envelope {
  id: string;
  name: string;
  /** Amount assigned to this envelope for the month, in millimes. */
  budgeted: number;
  /** Step 5.0: unspent money of earlier months moves into this envelope. Missing means false. */
  carryOver?: boolean;
  /** "YYYY-MM": the first month that counts for carry-over. Set when the switch is turned on. */
  carryFrom?: string | null;
  /** Money carried in from earlier months (millimes). Worked out by `withCarryOver`, never stored. */
  carriedIn?: number;
}

export interface Expense {
  id: string;
  envelopeId: string;
  /** Positive = money spent. A negative amount is a refund. */
  amount: number;
  /** "YYYY-MM-DD" */
  date: string;
  /** What it was, e.g. "taxi to work". Optional. */
  note?: string;
}

/** ok: under 80% used. warning: 80% to 100% used. over: spent more than budgeted. */
export type Level = "ok" | "warning" | "over";

export interface EnvelopeStatus {
  id: string;
  name: string;
  /** What can be spent this month: the monthly budget plus the money carried in. */
  budgeted: number;
  /** The part of `budgeted` that came from earlier months. 0 when carry-over is off. */
  carriedIn: number;
  spent: number;
  remaining: number;
  /** Whole percent of the budget used, never below 0. A zero budget with spending counts as 100. */
  usedPercent: number;
  level: Level;
}

export interface Pace {
  /** Whole percent of the month that has passed, counting today. */
  elapsedPercent: number;
  usedPercent: number;
  /** usedPercent - elapsedPercent. Positive means spending faster than the calendar. */
  aheadBy: number;
  /** True when aheadBy is strictly greater than the tolerance. */
  ahead: boolean;
}

export const WARNING_PERCENT = 80;
export const DEFAULT_PACE_TOLERANCE = 15;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDate(iso: string): { year: number; month: number; day: number } {
  const match = DATE_RE.exec(iso);
  if (!match) throw new Error(`Invalid date: "${iso}" (expected YYYY-MM-DD)`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`Invalid date: "${iso}"`);
  }
  return { year, month, day };
}

/** month is 1-12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** "2026-12-13" -> "2026-12" */
export function monthOf(isoDate: string): string {
  const { year, month } = parseDate(isoDate);
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function isValidIsoDate(iso: string): boolean {
  try {
    parseDate(iso);
    return true;
  } catch {
    return false;
  }
}

/** Add (or subtract, with a negative number) whole days to an ISO date. */
export function addDays(iso: string, days: number): string {
  const { year, month, day } = parseDate(iso);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function expensesInMonth(expenses: readonly Expense[], month: string): Expense[] {
  return expenses.filter((e) => monthOf(e.date) === month);
}

/** Status of one envelope. Pass only the expenses of the month you want to look at. */
export function envelopeStatus(envelope: Envelope, expenses: readonly Expense[]): EnvelopeStatus {
  const spent = sum(expenses.filter((e) => e.envelopeId === envelope.id).map((e) => e.amount));
  const carriedIn = envelope.carriedIn ?? 0;
  const available = envelope.budgeted + carriedIn;
  const remaining = subtract(available, spent);
  const usedPercent =
    available > 0 ? Math.max(0, Math.floor((spent * 100) / available)) : spent > 0 ? 100 : 0;
  const level: Level = spent > available ? "over" : usedPercent >= WARNING_PERCENT ? "warning" : "ok";
  return {
    id: envelope.id,
    name: envelope.name,
    budgeted: available,
    carriedIn,
    spent,
    remaining,
    usedPercent,
    level,
  };
}

/** Status of every envelope for one month ("YYYY-MM"). Expenses of other months are ignored. */
export function monthStatuses(
  envelopes: readonly Envelope[],
  expenses: readonly Expense[],
  month: string,
): EnvelopeStatus[] {
  const inMonth = expensesInMonth(expenses, month);
  return envelopes.map((envelope) => envelopeStatus(envelope, inMonth));
}

/** Is this envelope spending faster than the calendar? Use it for the current month only. */
export function pace(
  status: EnvelopeStatus,
  todayIso: string,
  tolerance: number = DEFAULT_PACE_TOLERANCE,
): Pace {
  const { year, month, day } = parseDate(todayIso);
  const elapsedPercent = Math.floor((day * 100) / daysInMonth(year, month));
  const aheadBy = status.usedPercent - elapsedPercent;
  return { elapsedPercent, usedPercent: status.usedPercent, aheadBy, ahead: aheadBy > tolerance };
}

/**
 * Should the screen warn that this envelope is being spent too fast?
 * Only while money is left and something was spent: a fixed bill that is
 * already fully paid is not a pace problem.
 */
export function paceAlert(
  status: EnvelopeStatus,
  todayIso: string,
  tolerance: number = DEFAULT_PACE_TOLERANCE,
): boolean {
  return status.spent > 0 && status.remaining > 0 && pace(status, todayIso, tolerance).ahead;
}

/**
 * Move budget from one envelope to another. Returns a new array; the input is not changed.
 * You can only move what is still unspent in the source envelope.
 * Pass the expenses of the month you are moving money in.
 */
export function moveMoney(
  envelopes: readonly Envelope[],
  expenses: readonly Expense[],
  fromId: string,
  toId: string,
  amount: number,
): Envelope[] {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new RangeError("Amount to move must be a positive integer number of millimes");
  }
  if (fromId === toId) throw new Error("Cannot move money into the same envelope");
  const from = envelopes.find((e) => e.id === fromId);
  const to = envelopes.find((e) => e.id === toId);
  if (!from) throw new Error(`Unknown envelope: ${fromId}`);
  if (!to) throw new Error(`Unknown envelope: ${toId}`);
  const available = envelopeStatus(from, expenses).remaining;
  if (amount > available) {
    throw new RangeError(`Only ${available} millimes are left in "${from.name}"`);
  }
  return envelopes.map((e) =>
    e.id === fromId
      ? { ...e, budgeted: e.budgeted - amount }
      : e.id === toId
        ? { ...e, budgeted: e.budgeted + amount }
        : e,
  );
}

/** Income not yet assigned to an envelope. Negative means you assigned more than you earn. */
export function unassigned(income: number, envelopes: readonly Envelope[]): number {
  return subtract(income, sum(envelopes.map((e) => e.budgeted)));
}

export interface Totals {
  budgeted: number;
  spent: number;
  remaining: number;
}

export function totals(statuses: readonly EnvelopeStatus[]): Totals {
  return {
    budgeted: sum(statuses.map((s) => s.budgeted)),
    spent: sum(statuses.map((s) => s.spent)),
    remaining: sum(statuses.map((s) => s.remaining)),
  };
}
