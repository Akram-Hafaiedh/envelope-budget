import { friendlyAuthError, isValidEmail, validateAuthForm } from "./authForm";

describe("isValidEmail", () => {
    it("accepts normal addresses, with spaces around", () => {
        expect(isValidEmail("akram@example.com")).toBe(true);
        expect(isValidEmail("  a.b+c@mail.example.tn ")).toBe(true);
    });
    it("rejects the usual mistakes", () => {
        for (const bad of ["", "akram", "akram@example", "akram@", "@example.com", "a b@example.com", "a@b.c"]) {
            expect(isValidEmail(bad)).toBe(false);
        }
    });
});

describe("validateAuthForm", () => {
    it("asks for both fields", () => {
        expect(validateAuthForm("", "", "signin")).toEqual({ email: "Enter your email", password: "Enter your password" });
    });
    it("sign in accepts any non-empty password, so old short passwords still work", () => {
        expect(validateAuthForm("a@b.co", "123456", "signin")).toEqual({});
    });
    it("create account needs 8 characters", () => {
        expect(validateAuthForm("a@b.co", "1234567", "signup").password).toMatch(/at least 8/);
        expect(validateAuthForm("a@b.co", "12345678", "signup")).toEqual({});
    });
    it("flags a bad email", () => {
        expect(validateAuthForm("akram@example", "x", "signin").email).toMatch(/does not look right/);
    });
});

describe("friendlyAuthError", () => {
    it("rewrites the common Supabase messages", () => {
        expect(friendlyAuthError("Invalid login credentials")).toMatch(/incorrect/);
        expect(friendlyAuthError("Email not confirmed")).toMatch(/Confirm your email/);
        expect(friendlyAuthError("User already registered")).toMatch(/already registered/);
        expect(friendlyAuthError("email rate limit exceeded")).toMatch(/Too many/);
        expect(friendlyAuthError("TypeError: Failed to fetch")).toMatch(/Could not reach/);
    });
    it("passes unknown messages through", () => {
        expect(friendlyAuthError("Something odd")).toBe("Something odd");
    });
});
