// Rules for the change-password form (step V3). Pure TypeScript: no React, no Expo.

export const MIN_PASSWORD_LENGTH = 8;

export interface PasswordRules {
    /** At least MIN_PASSWORD_LENGTH characters. */
    long: boolean;
    /** The two new passwords are the same, and not empty. */
    matches: boolean;
    /** The new password is not the current one. */
    different: boolean;
}

export function passwordRules(current: string, next: string, repeat: string): PasswordRules {
    return {
        long: next.length >= MIN_PASSWORD_LENGTH,
        matches: next !== "" && next === repeat,
        different: next !== "" && next !== current,
    };
}

export type PasswordChangeResult = { ok: true } | { ok: false; error: string };

export function validatePasswordChange(current: string, next: string, repeat: string): PasswordChangeResult {
    if (!current) return { ok: false, error: "Enter your current password" };
    const rules = passwordRules(current, next, repeat);
    if (!rules.long) return { ok: false, error: `Use at least ${MIN_PASSWORD_LENGTH} characters` };
    if (!rules.matches) return { ok: false, error: "The new passwords do not match" };
    if (!rules.different) return { ok: false, error: "Choose a password different from the current one" };
    return { ok: true };
}
