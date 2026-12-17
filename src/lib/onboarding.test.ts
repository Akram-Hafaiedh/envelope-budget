import { hasSeenWelcome, markWelcomeSeen } from "./onboarding";
import type { KeyValueStorage } from "./languageStore";

function memoryStorage() {
    const data = new Map<string, string>();
    const storage: KeyValueStorage = {
        getItem: async (k) => data.get(k) ?? null,
        setItem: async (k, v) => void data.set(k, v),
    };
    return { storage, data };
}

describe("welcome flag", () => {
    it("is unseen until marked, then stays seen", async () => {
        const { storage } = memoryStorage();
        expect(await hasSeenWelcome(storage)).toBe(false);
        await markWelcomeSeen(storage);
        expect(await hasSeenWelcome(storage)).toBe(true);
    });

    it("a storage failure counts as seen so the person is never trapped on the welcome", async () => {
        const broken: KeyValueStorage = {
            getItem: async () => {
                throw new Error("no storage");
            },
            setItem: async () => {},
        };
        expect(await hasSeenWelcome(broken)).toBe(true);
        await expect(markWelcomeSeen(broken)).resolves.toBeUndefined();
    });
});
