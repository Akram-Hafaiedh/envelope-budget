// Rules and friendlier messages for the sign-in / create-account form. Pure TypeScript: no React, no Expo.

import { MIN_PASSWORD_LENGTH } from "./passwordForm";

export type AuthMode = "signin" | "signup";
export type AuthFormErrors = Partial<Record<"email" | "password", string>>;

/** Deliberately simple: something@something.something, no spaces. The server has the last word. */
export function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validateAuthForm(email: string, password: string, mode: AuthMode): AuthFormErrors {
    const errors: AuthFormErrors = {};
    if (!email.trim()) errors.email = "Enter your email";
    else if (!isValidEmail(email)) errors.email = "That email does not look right. Use the format name@example.com";
    if (!password) errors.password = "Enter your password";
    else if (mode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
        errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    }
    return errors;
}

/** Turns the messages Supabase sends into short sentences that say what to do. Unknown messages pass through. */
export function friendlyAuthError(message: string): string {
    const m = message.toLowerCase();
    if (m.includes("invalid login credentials")) return "Email or password is incorrect. Check them and try again.";
    if (m.includes("email not confirmed")) return "Confirm your email first. Check your inbox for the link we sent.";
    if (m.includes("already registered") || m.includes("already been registered")) {
        return "That email is already registered. Try signing in instead.";
    }
    if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a few minutes and try again.";
    if (m.includes("password") && (m.includes("at least") || m.includes("weak") || m.includes("short"))) {
        return "That password is too weak. Use a longer one with letters and numbers.";
    }
    if (m.includes("failed to fetch") || m.includes("network")) return "Could not reach the server. Check your connection.";
    return message;
}
