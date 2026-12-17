import { formatMoney } from "../core/money";
import type { Profile } from "../core/profile";
import type { ProfileApi } from "./profileApi";
import {
    connectProfile,
    disconnectProfile,
    getProfileState,
    hydrateProfile,
    KeyValueStorage,
    resetProfileStore,
    saveProfile,
} from "./profileStore";

function memoryStorage(initial: Record<string, string> = {}) {
    const data = new Map(Object.entries(initial));
    const storage: KeyValueStorage = {
        getItem: async (k) => data.get(k) ?? null,
        setItem: async (k, v) => void data.set(k, v),
        removeItem: async (k) => void data.delete(k),
    };
    return { storage, data };
}

function fakeApi(stored: Profile | null = null) {
    const saved: Profile[] = [];
    const api: ProfileApi & { failNext: string | null; loadGate: Promise<void> | null } = {
        failNext: null,
        loadGate: null,
        async load() {
            if (api.loadGate) await api.loadGate;
            return stored;
        },
        async save(_uid, profile) {
            if (api.failNext) {
                const message = api.failNext;
                api.failNext = null;
                throw new Error(message);
            }
            saved.push(profile);
        },
    };
    return { api, saved };
}

const AKRAM: Profile = { displayName: "Akram", theme: "dark", currency: "TND" };

beforeEach(() => resetProfileStore());

describe("hydrateProfile", () => {
    it("starts with the defaults and follows the phone", async () => {
        const { storage } = memoryStorage();
        await hydrateProfile(storage);
        expect(getProfileState()).toMatchObject({ displayName: "", theme: "system", hydrated: true, signedIn: false });
    });

    it("uses the copy of the last signed-in profile so the first screen has the right theme", async () => {
        const { storage } = memoryStorage({ "profile:last": JSON.stringify(AKRAM) });
        await hydrateProfile(storage);
        expect(getProfileState()).toMatchObject({ displayName: "Akram", theme: "dark", hydrated: true });
    });

    it("ignores a broken or odd saved copy", async () => {
        const { storage } = memoryStorage({ "profile:last": "not json" });
        await hydrateProfile(storage);
        expect(getProfileState().theme).toBe("system");
        const odd = memoryStorage({ "profile:last": JSON.stringify({ displayName: 5, theme: "blue" }) });
        resetProfileStore();
        await hydrateProfile(odd.storage);
        expect(getProfileState()).toMatchObject({ displayName: "", theme: "system" });
    });
});

describe("connectProfile", () => {
    it("loads the profile from the account and keeps a copy on the phone", async () => {
        const { storage, data } = memoryStorage();
        const { api } = fakeApi(AKRAM);
        await connectProfile(api, "u1", storage);
        expect(getProfileState()).toMatchObject({ displayName: "Akram", theme: "dark", signedIn: true, hydrated: true });
        expect(JSON.parse(data.get("profile:u1") as string)).toEqual(AKRAM);
        expect(JSON.parse(data.get("profile:last") as string)).toEqual(AKRAM);
    });

    it("shows the copy on the phone first, before the account answers", async () => {
        const { storage } = memoryStorage({ "profile:u1": JSON.stringify(AKRAM) });
        const { api } = fakeApi({ displayName: "Akram", theme: "light", currency: "TND" });
        let release = () => {};
        api.loadGate = new Promise<void>((r) => (release = r));
        const pending = connectProfile(api, "u1", storage);
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        expect(getProfileState().theme).toBe("dark");
        release();
        await pending;
        expect(getProfileState().theme).toBe("light");
    });

    it("keeps the defaults for a person who never saved a profile", async () => {
        const { storage } = memoryStorage();
        const { api } = fakeApi(null);
        await connectProfile(api, "u1", storage);
        expect(getProfileState()).toMatchObject({ displayName: "", theme: "system", signedIn: true });
    });

    it("keeps what the phone has when the account cannot be reached", async () => {
        const { storage } = memoryStorage({ "profile:u1": JSON.stringify(AKRAM) });
        const { api } = fakeApi();
        api.load = async () => {
            throw new Error("offline");
        };
        await connectProfile(api, "u1", storage);
        expect(getProfileState()).toMatchObject({ displayName: "Akram", theme: "dark", signedIn: true });
    });

    it("ignores a slow answer for someone who has since signed out", async () => {
        const { storage } = memoryStorage();
        const { api } = fakeApi(AKRAM);
        let release = () => {};
        api.loadGate = new Promise<void>((r) => (release = r));
        const pending = connectProfile(api, "u1", storage);
        await Promise.resolve();
        await Promise.resolve();
        disconnectProfile();
        release();
        await pending;
        expect(getProfileState()).toMatchObject({ displayName: "", theme: "system", signedIn: false });
    });
});

describe("disconnectProfile", () => {
    it("goes back to the defaults and forgets the last copy", async () => {
        const { storage, data } = memoryStorage();
        await connectProfile(fakeApi(AKRAM).api, "u1", storage);
        disconnectProfile();
        expect(getProfileState()).toMatchObject({ displayName: "", theme: "system", signedIn: false });
        await Promise.resolve();
        expect(data.has("profile:last")).toBe(false);
    });
});

describe("saveProfile", () => {
    it("shows the change at once and saves it to the account", async () => {
        const { storage, data } = memoryStorage();
        const { api, saved } = fakeApi(AKRAM);
        await connectProfile(api, "u1", storage);
        const result = saveProfile({ theme: "light" });
        expect(getProfileState().theme).toBe("light");
        expect(await result).toEqual({ ok: true });
        expect(saved).toEqual([{ displayName: "Akram", theme: "light", currency: "TND" }]);
        expect(JSON.parse(data.get("profile:last") as string).theme).toBe("light");
    });

    it("puts the old value back when the account refuses the change", async () => {
        const { storage } = memoryStorage();
        const { api } = fakeApi(AKRAM);
        await connectProfile(api, "u1", storage);
        api.failNext = "network down";
        const result = await saveProfile({ displayName: "Someone else" });
        expect(result).toEqual({ ok: false, error: "network down" });
        expect(getProfileState().displayName).toBe("Akram");
    });

    it("saves changes one after another, in order", async () => {
        const { storage } = memoryStorage();
        const { api, saved } = fakeApi(AKRAM);
        await connectProfile(api, "u1", storage);
        const first = saveProfile({ theme: "light" });
        const second = saveProfile({ displayName: "Akram H" });
        await Promise.all([first, second]);
        expect(saved).toEqual([
            { displayName: "Akram", theme: "light", currency: "TND" },
            { displayName: "Akram H", theme: "light", currency: "TND" },
        ]);
        expect(getProfileState()).toMatchObject({ displayName: "Akram H", theme: "light" });
    });

    it("refuses when nobody is signed in", async () => {
        const result = await saveProfile({ theme: "dark" });
        expect(result.ok).toBe(false);
        expect(getProfileState().theme).toBe("system");
    });
});

describe("currency on the profile (step V6)", () => {
    beforeEach(() => resetProfileStore());
    afterEach(() => resetProfileStore());

    it("is saved with the profile and sets how money is shown", async () => {
        const { api, saved } = fakeApi(AKRAM);
        await connectProfile(api, "u1", memoryStorage().storage);
        expect(formatMoney(12500)).toBe("12,500 TND");
        const result = await saveProfile({ currency: "EUR" });
        expect(result.ok).toBe(true);
        expect(saved.at(-1)).toMatchObject({ currency: "EUR" });
        expect(formatMoney(12500)).toBe("12,50 EUR");
    });

    it("goes back to the old currency when the account refuses the change", async () => {
        const { api } = fakeApi(AKRAM);
        await connectProfile(api, "u1", memoryStorage().storage);
        api.failNext = "denied";
        await saveProfile({ currency: "USD" });
        expect(getProfileState().currency).toBe("TND");
        expect(formatMoney(12500)).toBe("12,500 TND");
    });

    it("an unknown saved code becomes TND, and signing out resets it", async () => {
        const odd = memoryStorage({ "profile:last": JSON.stringify({ displayName: "A", theme: "dark", currency: "XYZ" }) });
        await hydrateProfile(odd.storage);
        expect(getProfileState().currency).toBe("TND");
        const { api } = fakeApi({ ...AKRAM, currency: "EUR" });
        await connectProfile(api, "u1", memoryStorage().storage);
        expect(formatMoney(1000)).toBe("1,00 EUR");
        disconnectProfile();
        expect(formatMoney(1000)).toBe("1,000 TND");
    });
});
