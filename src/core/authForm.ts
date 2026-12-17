// Rules and friendlier messages for the sign-in / create-account form. Pure TypeScript: no React, no Expo.

import { tr } from "../i18n";
import { MIN_PASSWORD_LENGTH } from "./passwordForm";

export type AuthMode = "signin" | "signup";
export type AuthFormErrors = Partial<Record<"email" | "password", string>>;

/** Deliberately simple: something@something.something, no spaces. The server has the last word. */
export function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validateAuthForm(email: string, password: string, mode: AuthMode): AuthFormErrors {
    const errors: AuthFormErrors = {};
    if (!email.trim()) errors.email = tr("auth.enterEmail");
    else if (!isValidEmail(email)) errors.email = tr("auth.emailInvalid");
    if (!password) errors.password = tr("auth.enterPassword");
    else if (mode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
        errors.password = tr("pw.atLeast", { min: MIN_PASSWORD_LENGTH });
    }
    return errors;
}

/** Turns the messages Supabase sends into short sentences that say what to do. Unknown messages pass through. */
export function friendlyAuthError(message: string): string {
    const m = message.toLowerCase();
    if (m.includes("invalid login credentials")) return tr("auth.errInvalid");
    if (m.includes("email not confirmed")) return tr("auth.errUnconfirmed");
    if (m.includes("already registered") || m.includes("already been registered")) {
        return tr("auth.errRegistered");
    }
    if (m.includes("rate limit") || m.includes("too many")) return tr("auth.errRate");
    if (m.includes("password") && (m.includes("at least") || m.includes("weak") || m.includes("short"))) {
        return tr("auth.errWeak");
    }
    if (m.includes("failed to fetch") || m.includes("network")) return tr("auth.errNetwork");
    return message;
}
