// The app's budget data (step 4.2).
// Signed out: sample data in memory, as before.
// Signed in: loaded from Supabase through a BudgetApi, and new expenses are saved there first.
// Screens read it through useBudget and never talk to Supabase themselves.

import { EnvelopeValues, envelopeIdFor } from "../core/envelopeForm";
import { Envelope, Expense, monthOf } from "../core/envelopes";
import { NewExpense } from "../core/expenseForm";
import { toIsoDate } from "../core/months";
import { BudgetApi, HAS_EXPENSES_MESSAGE } from "./budgetApi";
import { SAMPLE_INCOME, SAMPLE_MONTH, SAMPLE_TODAY, sampleEnvelopes, sampleExpenses } from "./sampleData";

export type Source = "sample" | "synced";

export interface BudgetState {
  envelopes: readonly Envelope[];
  expenses: readonly Expense[];
  /** Income for the month, in millimes. */
  income: number;
  /** "YYYY-MM-DD". Fixed in sample mode, the device's date once signed in. */
  today: string;
  /** "YYYY-MM" of today. Only this month's expenses are loaded. */
  month: string;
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
  expenses: sampleExpenses,
  income: SAMPLE_INCOME,
  today: SAMPLE_TODAY,
  month: SAMPLE_MONTH,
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

async function loadInto(run: number, uid: string, theApi: BudgetApi, today: string, month: string): Promise<void> {
  try {
    let data = await theApi.load(uid, month);
    // Only a brand-new account has neither envelopes nor income: someone who deleted every envelope on purpose
    // must not get the starter ones back.
    if (data.envelopes.length === 0 && data.income === 0) {
      await theApi.seed(uid, month, STARTER_ENVELOPES, STARTER_INCOME);
      data = await theApi.load(uid, month);
    }
    if (run !== loadId) return;
    set({ ...state, ...data, today, month, source: "synced", loading: false, error: null });
  } catch (e) {
    if (run !== loadId) return;
    set({ ...state, loading: false, error: messageOf(e) });
  }
}

/** Sign-in: load this person's budget. Calling it again for the same person (token refresh) does nothing. */
export async function connect(newApi: BudgetApi, newUserId: string, now: Date = new Date()): Promise<void> {
  if (userId === newUserId && api === newApi && !state.error) return;
  epoch++;
  const run = ++loadId;
  api = newApi;
  userId = newUserId;
  const today = toIsoDate(now);
  const month = monthOf(today);
  set({ envelopes: [], expenses: [], income: 0, today, month, source: "synced", loading: true, error: null });
  await loadInto(run, newUserId, newApi, today, month);
}

/** Sign-out: forget the person's data and go back to the sample. */
export function disconnect(): void {
  const wasSynced = state.source === "synced";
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
  const today = toIsoDate(now);
  set({ ...state, loading: true, error: null });
  await loadInto(run, userId, api, today, monthOf(today));
}

/** Synced: saved in the database first, so a failure is reported and nothing is shown that was not saved. */
export async function addExpense(input: NewExpense): Promise<AddResult> {
  if (state.source === "synced") {
    if (!api || !userId) return { ok: false, error: "You are signed out" };
    const forEpoch = epoch;
    try {
      const expense = await api.insertExpense(userId, input);
      if (forEpoch === epoch && !state.expenses.some((e) => e.id === expense.id)) {
        set({ ...state, expenses: [...state.expenses, expense] });
      }
      return { ok: true, expense };
    } catch (e) {
      return { ok: false, error: messageOf(e) };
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
  try {
    await save(api, userId);
    if (forEpoch === epoch) set(apply());
    return { ok: true };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}

export async function addEnvelope(values: EnvelopeValues): Promise<SaveResult> {
  const envelope: Envelope = { id: envelopeIdFor(values.name, state.envelopes), ...values };
  if (state.source !== "synced") {
    set({ ...state, envelopes: [...state.envelopes, envelope] });
    return { ok: true };
  }
  return saved(
    async (a, uid) => {
      await a.insertEnvelope(uid, envelope);
    },
    () => ({ ...state, envelopes: [...state.envelopes, envelope] }),
  );
}

export async function updateEnvelope(id: string, values: EnvelopeValues): Promise<SaveResult> {
  const change = (): BudgetState => ({
    ...state,
    envelopes: state.envelopes.map((e) => (e.id === id ? { ...e, ...values } : e)),
  });
  if (!state.envelopes.some((e) => e.id === id)) return { ok: false, error: "This envelope no longer exists" };
  if (state.source !== "synced") {
    set(change());
    return { ok: true };
  }
  return saved(async (a, uid) => {
    await a.updateEnvelope(uid, id, values);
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

/** Income of the current month. */
export async function setIncome(income: number): Promise<SaveResult> {
  if (state.source !== "synced") {
    set({ ...state, income });
    return { ok: true };
  }
  const month = state.month;
  return saved(
    (a, uid) => a.setIncome(uid, month, income),
    () => ({ ...state, income }),
  );
}

/** For tests. */
export function resetStore(): void {
  epoch++;
  loadId++;
  api = null;
  userId = null;
  nextLocalId = 1;
  set(sampleState());
}
