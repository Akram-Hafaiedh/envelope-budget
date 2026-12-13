import { useSyncExternalStore } from "react";

import { BudgetState, getState, subscribe } from "../lib/budgetStore";

/** The current envelopes and expenses. Re-renders the screen when they change. */
export function useBudget(): BudgetState {
    return useSyncExternalStore(subscribe, getState, getState);
}
