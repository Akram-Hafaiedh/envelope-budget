import { useEffect, useSyncExternalStore } from "react";

import { BudgetState, getState, subscribe } from "../lib/budgetStore";
import { ensureSync } from "../lib/sync";

/** The current envelopes and expenses. Re-renders the screen when they change. */
export function useBudget(): BudgetState {
    useEffect(() => {
        ensureSync();
    }, []);
    return useSyncExternalStore(subscribe, getState, getState);
}
