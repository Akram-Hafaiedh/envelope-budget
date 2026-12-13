// In-memory store for Phase 3. Data is lost when the app restarts.
// Phase 4 replaces this file with Supabase; screens keep using the same hook.

import { Envelope, Expense } from "../core/envelopes";
import { NewExpense } from "../core/expenseForm";
import { sampleEnvelopes, sampleExpenses } from "./sampleData";

export interface BudgetState {
    envelopes: readonly Envelope[];
    expenses: readonly Expense[];
}

const initial = (): BudgetState => ({ envelopes: sampleEnvelopes, expenses: sampleExpenses });

let state: BudgetState = initial();
let nextId = 1;
const listeners = new Set<() => void>();

export function getState(): BudgetState {
    return state;
}

export function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function addExpense(input: NewExpense): Expense {
    const expense: Expense = { ...input, id: `local-${nextId++}` };
    state = { ...state, expenses: [...state.expenses, expense] };
    listeners.forEach((l) => l());
    return expense;
}

/** For tests. */
export function resetStore(): void {
    state = initial();
    nextId = 1;
    listeners.forEach((l) => l());
}
