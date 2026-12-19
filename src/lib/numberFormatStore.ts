// The number format the app shows amounts in. A setting of this phone, not of the account,
// like the language: it works before anyone signs in. "default" follows the language.
// Screens read the effective format through useNumberFormat; money.ts reads it through
// activeNumberFormat, which this store keeps in sync.

import { KeyValueStorage } from "./languageStore";
import { NumberFormat, parseNumberFormat, setActiveNumberFormat } from "../core/numberFormat";

export interface NumberFormatState {
    /** The custom choice, or null for "same as the language". */
    custom: NumberFormat | null;
    /** The saved choice has been read. */
    hydrated: boolean;
}

const KEY = "numberFormat";

let storage: KeyValueStorage | null = null;
let state: NumberFormatState = { custom: null, hydrated: false };
const listeners = new Set<() => void>();

function set(custom: NumberFormat | null, hydrated: boolean): void {
    state = { custom, hydrated };
    setActiveNumberFormat(custom); // amount text built when something happens uses the same format
    listeners.forEach((l) => l());
}

export function getNumberFormatState(): NumberFormatState {
    return state;
}

export function subscribeNumberFormat(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** App start: read the saved choice. */
export async function hydrateNumberFormat(store: KeyValueStorage): Promise<void> {
    storage = store;
    let saved: NumberFormat | null = null;
    try {
        saved = parseNumberFormat(await store.getItem(KEY));
    } catch {
        // no saved choice: follow the language
    }
    set(saved, true);
}

/** Changes the format straight away and remembers it on this phone. Null goes back to the language default. */
export async function setNumberFormatPreference(custom: NumberFormat | null): Promise<void> {
    set(custom, true);
    try {
        await storage?.setItem(KEY, custom ? JSON.stringify(custom) : "default");
    } catch {
        // The choice still applies until the app closes.
    }
}

/** For tests. */
export function resetNumberFormatStore(): void {
    storage = null;
    state = { custom: null, hydrated: false };
    setActiveNumberFormat(null);
    listeners.clear();
}
