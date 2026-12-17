// The person's profile: display name and light/dark choice (step V3).
// Signed out: defaults, and the theme follows the phone.
// Signed in: loaded from the account. A copy is kept on the phone so the right theme shows before the answer arrives.
// Screens read it through useProfile.

import { parseCurrency, setActiveCurrency } from "../core/currency";
import { DEFAULT_PROFILE, Profile, parseTheme } from "../core/profile";
import type { ProfileApi } from "./profileApi";

export interface KeyValueStorage {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
}

export interface ProfileState extends Profile {
    /** The saved copy on the phone has been read, so the first screen can use the right theme. */
    hydrated: boolean;
    /** True while someone is signed in and the profile can be saved to the account. */
    signedIn: boolean;
}

export type ProfileSaveResult = { ok: true } | { ok: false; error: string };

const LAST_KEY = "profile:last"; // the last signed-in person's profile, read before sign-in is known
const keyFor = (userId: string) => `profile:${userId}`;

const initial = (): ProfileState => ({ ...DEFAULT_PROFILE, hydrated: false, signedIn: false });

let state: ProfileState = initial();
let storage: KeyValueStorage | null = null;
let api: ProfileApi | null = null;
let userId: string | null = null;
let epoch = 0; // changes when the signed-in person changes
let queue: Promise<unknown> = Promise.resolve(); // saves go to the database one after another
const listeners = new Set<() => void>();

function set(next: ProfileState): void {
    state = next;
    setActiveCurrency(next.currency); // money is formatted with the person's currency everywhere
    listeners.forEach((l) => l());
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : "Something went wrong");

function parseProfile(text: string | null): Profile | null {
    if (!text) return null;
    try {
        const raw: unknown = JSON.parse(text);
        if (typeof raw !== "object" || raw === null) return null;
        const { displayName, theme, currency } = raw as Record<string, unknown>;
        return {
            displayName: typeof displayName === "string" ? displayName : "",
            theme: parseTheme(theme),
            currency: parseCurrency(currency),
        };
    } catch {
        return null;
    }
}

async function remember(profile: Profile): Promise<void> {
    if (!storage || !userId) return;
    const text = JSON.stringify(profile);
    try {
        await Promise.all([storage.setItem(keyFor(userId), text), storage.setItem(LAST_KEY, text)]);
    } catch {
        // The copy on the phone is only a convenience; the account is the source of truth.
    }
}

export function getProfileState(): ProfileState {
    return state;
}

export function subscribeProfile(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** App start: read the saved copy so the first screen already has the right theme. */
export async function hydrateProfile(store: KeyValueStorage): Promise<void> {
    storage = store;
    let last: Profile | null = null;
    try {
        last = parseProfile(await store.getItem(LAST_KEY));
    } catch {
        // no saved copy
    }
    // Do not overwrite a profile that connectProfile already loaded.
    if (state.signedIn) {
        set({ ...state, hydrated: true });
        return;
    }
    set({ ...state, ...(last ?? DEFAULT_PROFILE), hydrated: true });
}

/** Someone signed in: show their saved copy now, then load the real one from the account. */
export async function connectProfile(newApi: ProfileApi, newUserId: string, store: KeyValueStorage | null = storage): Promise<void> {
    epoch += 1;
    const run = epoch;
    api = newApi;
    userId = newUserId;
    storage = store;

    let cached: Profile | null = null;
    try {
        cached = store ? parseProfile(await store.getItem(keyFor(newUserId))) : null;
    } catch {
        // no saved copy
    }
    if (run !== epoch) return;
    set({ ...state, ...(cached ?? {}), hydrated: true, signedIn: true });

    try {
        const loaded = await newApi.load(newUserId);
        if (run !== epoch) return;
        if (loaded) {
            set({ ...state, ...loaded });
            await remember(loaded);
        }
    } catch {
        // Offline or a server problem: keep what the phone has.
    }
}

/** Signed out: back to the defaults, so the theme follows the phone again. */
export function disconnectProfile(): void {
    epoch += 1;
    api = null;
    userId = null;
    if (storage) void storage.removeItem(LAST_KEY).catch(() => undefined);
    set({ ...DEFAULT_PROFILE, hydrated: true, signedIn: false });
}

/** Changes the profile. Shows the change straight away and puts it back if the account refuses it. */
export function saveProfile(patch: Partial<Profile>): Promise<ProfileSaveResult> {
    if (!api || !userId) return Promise.resolve({ ok: false, error: "Sign in to save your profile" });
    const run = epoch;
    const theApi = api;
    const uid = userId;
    const before: Profile = { displayName: state.displayName, theme: state.theme, currency: state.currency };
    const next: Profile = { ...before, ...patch };
    set({ ...state, ...next });

    const job = queue.then(async (): Promise<ProfileSaveResult> => {
        try {
            await theApi.save(uid, next);
        } catch (e) {
            if (run === epoch) set({ ...state, ...before });
            return { ok: false, error: messageOf(e) };
        }
        if (run === epoch) await remember(next);
        return { ok: true };
    });
    queue = job;
    return job;
}

/** For tests. */
export function resetProfileStore(): void {
    epoch += 1;
    api = null;
    userId = null;
    storage = null;
    queue = Promise.resolve();
    state = initial();
    setActiveCurrency(state.currency);
    listeners.clear();
}
