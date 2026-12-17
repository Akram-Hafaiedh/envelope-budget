// Whether the welcome screen was already shown on this phone (the smart entry point, step V8).
// It is a device setting like the language: it must work before anyone signs in.

import type { KeyValueStorage } from "./languageStore";

const KEY = "welcomeSeen";

/** True once the person has picked an action on the welcome screen (or it could not be read: never trap them). */
export async function hasSeenWelcome(store: KeyValueStorage): Promise<boolean> {
    try {
        return (await store.getItem(KEY)) === "1";
    } catch {
        return true;
    }
}

/** Remember the choice so the welcome shows only on the very first launch. */
export async function markWelcomeSeen(store: KeyValueStorage): Promise<void> {
    try {
        await store.setItem(KEY, "1");
    } catch {
        // The welcome simply shows again on the next launch.
    }
}
