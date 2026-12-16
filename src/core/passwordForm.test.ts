import { passwordRules, validatePasswordChange } from "./passwordForm";

describe("passwordRules", () => {
    it("checks length, match and difference separately", () => {
        expect(passwordRules("old-pass", "newpass12", "newpass12")).toEqual({ long: true, matches: true, different: true });
        expect(passwordRules("old-pass", "short", "short")).toEqual({ long: false, matches: true, different: true });
        expect(passwordRules("old-pass", "newpass12", "newpass13")).toEqual({ long: true, matches: false, different: true });
        expect(passwordRules("samepass1", "samepass1", "samepass1")).toEqual({ long: true, matches: true, different: false });
    });

    it("does not tick anything for empty fields", () => {
        expect(passwordRules("", "", "")).toEqual({ long: false, matches: false, different: false });
    });
});

describe("validatePasswordChange", () => {
    it("accepts a good change", () => {
        expect(validatePasswordChange("old-pass", "newpass12", "newpass12")).toEqual({ ok: true });
    });

    it("asks for the current password first", () => {
        expect(validatePasswordChange("", "newpass12", "newpass12")).toEqual({ ok: false, error: "Enter your current password" });
    });

    it("explains the first rule that fails", () => {
        expect(validatePasswordChange("old-pass", "short", "short")).toEqual({ ok: false, error: "Use at least 8 characters" });
        expect(validatePasswordChange("old-pass", "newpass12", "other-one")).toEqual({
            ok: false,
            error: "The new passwords do not match",
        });
        expect(validatePasswordChange("samepass1", "samepass1", "samepass1")).toEqual({
            ok: false,
            error: "Choose a password different from the current one",
        });
    });
});
