// The app's budget data (step 4.2).
// Signed out: sample data in memory, as before.
// Signed in: loaded from Supabase through a BudgetApi, and new expenses are saved there first.
// Screens read it through useBudget and never talk to Supabase themselves.

import { withCarryOver } from "../core/carryOver";
import { resolveBudgets, MonthBudget } from "../core/monthBudgets";
import { EnvelopeValues, envelopeIdFor } from "../core/envelopeForm";
import { Envelope, Expense, monthOf } from "../core/envelopes";
import { NewExpense } from "../core/expenseForm";
import { asOfDate, canViewMonth, toIsoDate } from "../core/months";
import { BudgetApi, HAS_EXPENSES_MESSAGE } from "./budgetApi";
import { SAMPLE_INCOME, SAMPLE_MONTH, SAMPLE_TODAY, sampleEnvelopes, sampleExpenses } from "./sampleData";

export type Source = "sample" | "synced";

export interface BudgetState {
  /** Envelopes that are not archived. */
  envelopes: readonly Envelope[];
  /** Archived envelopes: hidden from the lists and totals, their expenses stay in the history. */
  archived: readonly Envelope[];
  expenses: readonly Expense[];
  /** Step 5.0: earlier months' expenses of the envelopes that carry over. Only used to work out `carriedIn`. */
  history: readonly Expense[];
  /** Income for the month, in millimes. */
  income: number;
  /** Step 5.2: the per-month budget rows loaded for this month (months after it are not needed). */
  budgets: readonly MonthBudget[];
  /**
   * "YYYY-MM-DD": the date the screens treat as today. Fixed in sample mode. Signed in it is the device's date
   * in the current month, the last day of a past month (fully elapsed) and the first day of a later one (step 5.1).
   */
  today: string;
  /** "YYYY-MM" being looked at (step 5.1). Only this month's expenses are loaded. */
  month: string;
  /** "YYYY-MM" of the device's real date. The month switcher goes back freely and one month forward. */
  realMonth: string;
  source: Source;
  loading: boolean;
  error: string | null;
}

export type AddResult = { ok: true; expense: Expense } | { ok: false; error: string };

// A new account starts with these envelopes; the person edits them from the envelopes screen.
const STARTER_ENVELOPES: readonly Envelope[] = sampleEnvelopes;
const STARTER_INCOME = SAMPLE_INCOME;

const sampleState = (): BudgetState => ({
  envelopes: sampleEnvelopes,
  archived: [],
  expenses: sampleExpenses,
  history: [],
  income: SAMPLE_INCOME,
  budgets: [],
  today: SAMPLE_TODAY,
  month: SAMPLE_MONTH,
  realMonth: SAMPLE_MONTH,
  source: "sample",
  loading: false,
  error: null,
});

let state: BudgetState = sampleState();
let api: BudgetApi | null = null;
let userId: string | null = null;
let epoch = 0; // changes when the signed-in person changes
let loadId = 0; // changes on every load, so an older answer cannot overwrite a newer one
let nextLocalId = 1;
let stopListening: (() => void) | null = null;
let quietTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSaves = 0; // saves of this device that are waiting for the database
let localChanges = 0; // counts the saves of this device that finished
const listeners = new Set<() => void>();

function set(next: BudgetState): void {
  state = next;
  listeners.forEach((l) => l());
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : "Something went wrong");

export function getState(): BudgetState {
  return state;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type Loaded = Awaited<ReturnType<BudgetApi["load"]>>;

/** The loaded data as the state keeps it: budgets resolved for the month, carried-in money worked out. */
function derived(
  data: Loaded,
  month: string,
): Pick<BudgetState, "envelopes" | "archived" | "expenses" | "history" | "income" | "budgets"> {
  const history = data.history ?? [];
  const budgets = data.budgets ?? [];
  // Carry-over first: it needs each past month's own budget, then the viewed month's budget is resolved on top.
  const carried = withCarryOver(data.envelopes, history, month, budgets);
  const archivedCarried = withCarryOver(data.archived, history, month, budgets);
  return {
    ...data,
    history,
    budgets,
    envelopes: resolveBudgets(carried, budgets, month),
    archived: resolveBudgets(archivedCarried, budgets, month),
  };
}

async function loadInto(run: number, uid: string, theApi: BudgetApi, when: When): Promise<void> {
  const { today, month, realMonth } = when;
  try {
    let data = await theApi.load(uid, month);
    // Only a brand-new account has neither envelopes nor income: someone who deleted every envelope on purpose
    // must not get the starter ones back.
    if (data.envelopes.length === 0 && data.archived.length === 0 && data.income === 0) {
      await theApi.seed(uid, month, STARTER_ENVELOPES, STARTER_INCOME);
      data = await theApi.load(uid, month);
    }
    if (run !== loadId) return;
    set({ ...state, ...derived(data, month), today, month, realMonth, source: "synced", loading: false, error: null });
    startLive(uid, theApi);
  } catch (e) {
    if (run !== loadId) return;
    set({ ...state, loading: false, error: messageOf(e) });
  }
}

/** Which month is shown and what counts as today in it. */
type When = { today: string; month: string; realMonth: string };

/** Looking at the current month keeps following the device's date (a new day, a new month); another month stays put. */
function whenFor(now: Date, month: string | null): When {
  const realToday = toIsoDate(now);
  const realMonth = monthOf(realToday);
  const shown = month ?? realMonth;
  return { today: asOfDate(shown, realToday), month: shown, realMonth };
}

const followingNow = (): boolean => state.month === state.realMonth;

/** How long to wait after a change before reloading, so a burst of changes causes one reload. */
export const QUIET_RELOAD_DELAY_MS = 300;

function stopLive(): void {
  if (quietTimer) clearTimeout(quietTimer);
  quietTimer = null;
  stopListening?.();
  stopListening = null;
}

function scheduleQuietReload(): void {
  if (quietTimer) clearTimeout(quietTimer);
  quietTimer = setTimeout(() => {
    quietTimer = null;
    void refreshQuietly();
  }, QUIET_RELOAD_DELAY_MS);
}

/** Step 4.4: after the first load, reload whenever the database says something changed. */
function startLive(uid: string, theApi: BudgetApi): void {
  if (stopListening) return;
  stopListening = theApi.subscribe(uid, scheduleQuietReload);
}

/** Sign-in: load this person's budget. Calling it again for the same person (token refresh) does nothing. */
export async function connect(newApi: BudgetApi, newUserId: string, now: Date = new Date()): Promise<void> {
  if (userId === newUserId && api === newApi && !state.error) return;
  stopLive();
  epoch++;
  const run = ++loadId;
  api = newApi;
  userId = newUserId;
  const when = whenFor(now, null);
  set({ envelopes: [], archived: [], expenses: [], history: [], income: 0, budgets: [], ...when, source: "synced", loading: true, error: null });
  await loadInto(run, newUserId, newApi, when);
}

/** Sign-out: forget the person's data and go back to the sample. */
export function disconnect(): void {
  const wasSynced = state.source === "synced";
  stopLive();
  epoch++;
  loadId++;
  api = null;
  userId = null;
  if (wasSynced) set(sampleState());
}

/** Load again (pull to refresh, or retry after an error). Also picks up a new day or month. */
export async function refresh(now: Date = new Date()): Promise<void> {
  if (!api || !userId) return;
  const run = ++loadId;
  const when = whenFor(now, followingNow() ? null : state.month);
  set({ ...state, loading: true, error: null });
  await loadInto(run, userId, api, when);
}

/** Step 5.1: look at another month, any month in the past or the future. Synced mode only. */
export async function viewMonth(month: string, now: Date = new Date()): Promise<void> {
  if (!api || !userId || state.source !== "synced") return;
  const when = whenFor(now, month);
  if (!canViewMonth(month) || month === state.month) return;
  const run = ++loadId;
  set({ ...state, ...when, loading: true, error: null });
  await loadInto(run, userId, api, when);
}

const sameBudget = (a: BudgetState, b: Pick<BudgetState, "envelopes" | "archived" | "expenses" | "income">): boolean =>
  a.income === b.income &&
  JSON.stringify(a.envelopes) === JSON.stringify(b.envelopes) &&
  JSON.stringify(a.archived) === JSON.stringify(b.archived) &&
  JSON.stringify(a.expenses) === JSON.stringify(b.expenses);

/**
 * Load again without the loading spinner or an error card (a change made on another device, the app coming back
 * to the front). Nothing happens if it fails: the next change or a pull to refresh tries again. It never overwrites
 * a save of this device that is still in progress; it waits and reloads again instead.
 */
export async function refreshQuietly(now: Date = new Date()): Promise<void> {
  if (!api || !userId || state.source !== "synced") return;
  const run = loadId;
  const forEpoch = epoch;
  const changes = localChanges;
  const { today, month, realMonth } = whenFor(now, followingNow() ? null : state.month);
  let data;
  try {
    data = await api.load(userId, month);
  } catch {
    return;
  }
  if (forEpoch !== epoch || run !== loadId) return; // another person signed in, or a normal load took over
  if (pendingSaves > 0 || changes !== localChanges) {
    scheduleQuietReload(); // this answer may be older than a save of this device
    return;
  }
  const next = derived(data, month);
  if (sameBudget(state, next) && state.today === today && state.month === month && state.realMonth === realMonth) return;
  set({ ...state, ...next, today, month, realMonth });
}

/** Synced: saved in the database first, so a failure is reported and nothing is shown that was not saved. */
export async function addExpense(input: NewExpense): Promise<AddResult> {
  if (state.source === "synced") {
    if (!api || !userId) return { ok: false, error: "You are signed out" };
    const forEpoch = epoch;
    pendingSaves++;
    try {
      const expense = await api.insertExpense(userId, input);
      if (forEpoch === epoch && !state.expenses.some((e) => e.id === expense.id)) {
        set({ ...state, expenses: [...state.expenses, expense] });
      }
      return { ok: true, expense };
    } catch (e) {
      return { ok: false, error: messageOf(e) };
    } finally {
      pendingSaves--;
      localChanges++;
    }
  }
  const expense: Expense = { ...input, id: `local-${nextLocalId++}` };
  set({ ...state, expenses: [...state.expenses, expense] });
  return { ok: true, expense };
}

export type SaveResult = { ok: true } | { ok: false; error: string };

/** Synced: runs a save against the database; the state changes only when it worked and the person is still the same. */
async function saved(
  save: (theApi: BudgetApi, uid: string) => Promise<void>,
  apply: () => BudgetState,
): Promise<SaveResult> {
  if (!api || !userId) return { ok: false, error: "You are signed out" };
  const forEpoch = epoch;
  pendingSaves++;
  try {
    await save(api, userId);
    if (forEpoch === epoch) set(apply());
    return { ok: true };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  } finally {
    pendingSaves--;
    localChanges++;
  }
}

/** The envelope with its carry-over fields set from the switch, and `carriedIn` worked out again. */
function carrying(envelope: Envelope, switchOn: boolean | undefined, carryFrom: string | null): Envelope {
  const { carryOver: _a, carryFrom: _b, carriedIn: _c, ...rest } = envelope;
  const base: Envelope = switchOn === undefined ? envelope : switchOn ? { ...rest, carryOver: true, carryFrom } : rest;
  return base.carryOver ? { ...base, carriedIn: withCarryOver([base], state.history, state.month, state.budgets)[0]?.carriedIn ?? 0 } : base;
}

export async function addEnvelope(values: EnvelopeValues): Promise<SaveResult> {
  const { carryOver, ...plain } = values;
  const envelope: Envelope = carrying(
    { id: envelopeIdFor(values.name, [...state.envelopes, ...state.archived]), ...plain },
    carryOver,
    state.month,
  );
  if (state.source !== "synced") {
    set({ ...state, envelopes: [...state.envelopes, envelope] });
    return { ok: true };
  }
  return saved(
    async (a, uid) => {
      await a.insertEnvelope(uid, envelope);
    },
    // A reload triggered by this very insert may have added it already.
    () => ({
      ...state,
      envelopes: state.envelopes.some((e) => e.id === envelope.id) ? state.envelopes : [...state.envelopes, envelope],
    }),
  );
}

export async function updateEnvelope(
  id: string,
  values: EnvelopeValues,
  opts: { budgetThisMonthOnly?: boolean } = {},
): Promise<SaveResult> {
  const current = state.envelopes.find((e) => e.id === id);
  if (!current) return { ok: false, error: "This envelope no longer exists" };
  // Turning the switch on starts counting this month; leaving it on keeps the original start.
  const carryFrom = values.carryOver ? (current.carryOver && current.carryFrom ? current.carryFrom : state.month) : null;
  const { carryOver, ...plain } = values;
  const change = (): BudgetState => ({
    ...state,
    envelopes: state.envelopes.map((e) => (e.id === id ? carrying({ ...e, ...plain }, carryOver, carryFrom) : e)),
  });
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved(async (a, uid) => {
    // Step 5.2: the budget is saved for the month being looked at; "this month only" keeps it from propagating.
    await a.updateEnvelope(uid, id, { ...values, carryFrom, oneMonth: opts.budgetThisMonthOnly }, state.month);
  }, change);
}

/** An envelope that has expenses cannot be deleted: its budget can be set to 0 instead. */
export async function removeEnvelope(id: string): Promise<SaveResult> {
  const change = (): BudgetState => ({ ...state, envelopes: state.envelopes.filter((e) => e.id !== id) });
  if (state.expenses.some((e) => e.envelopeId === id)) return { ok: false, error: HAS_EXPENSES_MESSAGE };
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved((a, uid) => a.deleteEnvelope(uid, id), change);
}

/** Step V4: change an expense. A different envelopeId moves it; a date outside this month takes it off this month's list. */
export async function updateExpense(id: string, input: NewExpense): Promise<SaveResult> {
  if (!state.expenses.some((e) => e.id === id)) return { ok: false, error: "This expense no longer exists" };
  if (!state.envelopes.some((e) => e.id === input.envelopeId)) return { ok: false, error: "Pick an envelope" };
  const change = (): BudgetState => {
    const updated: Expense = { ...input, id };
    const inMonth = monthOf(input.date) === state.month;
    return {
      ...state,
      expenses: inMonth
        ? state.expenses.map((e) => (e.id === id ? updated : e))
        : state.expenses.filter((e) => e.id !== id),
    };
  };
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved(async (a, uid) => {
    await a.updateExpense(uid, id, input);
  }, change);
}

export async function removeExpense(id: string): Promise<SaveResult> {
  const change = (): BudgetState => ({ ...state, expenses: state.expenses.filter((e) => e.id !== id) });
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved((a, uid) => a.deleteExpense(uid, id), change);
}

/** Step V4: hide an envelope but keep its expenses in the history. */
export async function archiveEnvelope(id: string): Promise<SaveResult> {
  const envelope = state.envelopes.find((e) => e.id === id);
  if (!envelope) return { ok: false, error: "This envelope no longer exists" };
  const change = (): BudgetState => ({
    ...state,
    envelopes: state.envelopes.filter((e) => e.id !== id),
    archived: state.archived.some((e) => e.id === id) ? state.archived : [...state.archived, envelope],
  });
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved((a, uid) => a.archiveEnvelope(uid, id), change);
}

const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

export const NAME_TAKEN_MESSAGE = "You already have an envelope with this name. Rename it first.";

export async function restoreEnvelope(id: string): Promise<SaveResult> {
  const envelope = state.archived.find((e) => e.id === id);
  if (!envelope) return { ok: false, error: "This envelope is not archived" };
  if (state.envelopes.some((e) => sameName(e.name, envelope.name))) return { ok: false, error: NAME_TAKEN_MESSAGE };
  const change = (): BudgetState => ({
    ...state,
    archived: state.archived.filter((e) => e.id !== id),
    envelopes: state.envelopes.some((e) => e.id === id) ? state.envelopes : [...state.envelopes, envelope],
  });
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved((a, uid) => a.restoreEnvelope(uid, id), change);
}

/** Income of the month being looked at. `incomeThisMonthOnly` keeps it from becoming the fallback of later months. */
export async function setIncome(income: number, opts: { incomeThisMonthOnly?: boolean } = {}): Promise<SaveResult> {
  if (state.source !== "synced") {
    set({ ...state, income });
    return { ok: true };
  }
  const month = state.month;
  return saved(
    (a, uid) => a.setIncome(uid, month, income, opts.incomeThisMonthOnly),
    () => ({ ...state, income }),
  );
}

/** For tests. */
export function resetStore(): void {
  stopLive();
  pendingSaves = 0;
  localChanges = 0;
  epoch++;
  loadId++;
  api = null;
  userId = null;
  nextLocalId = 1;
  set(sampleState());
}
