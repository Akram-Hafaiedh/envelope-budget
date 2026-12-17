import { CURRENCIES } from "../core/currency";
import { expenseDateLabel, dayTitle, monthTitle } from "../core/dates";
import { validateAuthForm } from "../core/authForm";
import { validatePasswordChange } from "../core/passwordForm";
import { setActiveLang } from "./index";
import { en } from "./en";
import { fr } from "./fr";
import { langOfLocale, localizeError, MessageKey, parseLangPref, resolveLang, tr, trIn } from "./index";
import { getLanguageState, hydrateLanguage, KeyValueStorage, resetLanguageStore, setLanguagePreference } from "../lib/languageStore";

function memoryStorage(initial: Record<string, string> = {}) {
    const data = new Map(Object.entries(initial));
    const storage: KeyValueStorage = {
        getItem: async (k) => data.get(k) ?? null,
        setItem: async (k, v) => void data.set(k, v),
    };
    return { storage, data };
}

const params = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(",");

afterEach(() => resetLanguageStore());

describe("translations", () => {
    it("French has exactly the English keys", () => {
        expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    });

    it("every text uses the same {placeholders} in both languages and is not empty", () => {
        for (const key of Object.keys(en) as MessageKey[]) {
            expect(fr[key].trim()).not.toBe("");
            expect(params(fr[key])).toBe(params(en[key]));
        }
    });

    it("fills placeholders", () => {
        expect(trIn("en", "pwd.ruleLong", { min: 8 })).toBe("At least 8 characters");
        expect(trIn("fr", "pwd.ruleLong", { min: 8 })).toBe("Au moins 8 caractères");
    });

    it("localizes known error messages and passes others through", () => {
        expect(localizeError(en["err.signedOut"], "fr")).toBe(fr["err.signedOut"]);
        expect(localizeError("Something unknown", "fr")).toBe("Something unknown");
    });
});

describe("language choice", () => {
    it("reads the phone language", () => {
        expect(langOfLocale("fr-TN")).toBe("fr");
        expect(langOfLocale("ar-TN")).toBe("en");
        expect(resolveLang("system", "fr-FR")).toBe("fr");
        expect(resolveLang("en", "fr-FR")).toBe("en");
        expect(parseLangPref("de")).toBe("system");
    });

    it("follows a French phone until a choice is made, then remembers it", async () => {
        const { storage, data } = memoryStorage();
        await hydrateLanguage(storage, "fr-FR");
        expect(getLanguageState().lang).toBe("fr");
        expect(tr("common.back")).toBe(fr["common.back"]);
        await setLanguagePreference("en");
        expect(getLanguageState().lang).toBe("en");
        expect(data.get("language")).toBe("en");
        await hydrateLanguage(storage, "fr-FR");
        expect(getLanguageState()).toMatchObject({ preference: "en", lang: "en", hydrated: true });
    });
});

describe("French dates and messages", () => {
    it("names months and days in French", () => {
        expect(monthTitle("2026-12", "fr")).toBe("Décembre 2026");
        expect(dayTitle("2026-12-15", "fr")).toBe("15 décembre");
        expect(expenseDateLabel("2026-12-15", "2026-12-16", "fr")).toBe("Hier, 15 déc.");
        expect(monthTitle("2026-12", "en")).toBe("December 2026");
    });

    it("validators speak the active language", () => {
        setActiveLang("fr");
        expect(validateAuthForm("", "", "signin").email).toBe(fr["auth.enterEmail"]);
        const r = validatePasswordChange("old-password", "short", "short");
        expect(r.ok).toBe(false);
        setActiveLang("en");
        expect(validateAuthForm("", "", "signin").email).toBe(en["auth.enterEmail"]);
    });
});

describe("currency names", () => {
    it("every currency has a name in both languages", () => {
        for (const c of CURRENCIES) {
            expect(en[`cur.${c.code}` as MessageKey]).toBe(c.name);
            expect(fr[`cur.${c.code}` as MessageKey]).toBeTruthy();
        }
    });
});
