import { useEffect, useState } from "react";
import { Platform, useColorScheme } from "react-native";

import type { Hue } from "../core/envelopeLook";
import { useProfile } from "./useProfile";

const light = {
    bg: "#F3F6F4", card: "#FFFFFF", text: "#0F1B18", muted: "#55675F", track: "#E3E9E6",
    accent: "#0E7C66", onAccent: "#FFFFFF", ok: "#0E7C66", warning: "#96580A", over: "#BC3A33",
    heroA: "#0E7C66", heroB: "#0A5848", fabShadow: "rgba(14,124,102,0.32)",
    hues: {
        amber: "#C9821E", blue: "#2F78B7", rose: "#C2406A", indigo: "#4C57C0",
        violet: "#8A4FC0", cyan: "#1B8CA0", green: "#2F8F5B",
    } satisfies Record<Hue, string>,
};

const dark: typeof light = {
    bg: "#0B1311", card: "#131D1A", text: "#EAF2EF", muted: "#9DB0A9", track: "#213430",
    accent: "#4FD1B0", onAccent: "#06241C", ok: "#4FD1B0", warning: "#F2B45A", over: "#F58A83",
    heroA: "#14463B", heroB: "#0E352D", fabShadow: "rgba(79,209,176,0.22)",
    hues: {
        amber: "#F2B45A", blue: "#6FB1EA", rose: "#F08BA9", indigo: "#8F98F0",
        violet: "#C39BF0", cyan: "#62CBDD", green: "#5FD08E",
    },
};

const palettes = { light, dark };

export type Theme = typeof light;

/** Manrope weights, as loaded in the root layout. Use these instead of fontWeight. */
export const fonts = {
    medium: "Manrope_500Medium",
    semibold: "Manrope_600SemiBold",
    bold: "Manrope_700Bold",
    extrabold: "Manrope_800ExtraBold",
} as const;

export function useTheme(): Theme {
    const deviceScheme = useColorScheme();
    // "system" follows the phone. A person who picked light or dark on their account always gets that one.
    const choice = useProfile().theme;
    const scheme = choice === "system" ? deviceScheme : choice;
    // On web SSR, the server has no color-scheme media query and always renders light.
    // Defer dark-mode switching until after hydration to avoid a mismatch.
    const [mounted, setMounted] = useState(Platform.OS !== "web");

    useEffect(() => {
        setMounted(true);
    }, []);

    return palettes[mounted && scheme === "dark" ? "dark" : "light"];
}

/** A colour with some transparency, e.g. tint("#C9821E", 0.18). Used for soft backgrounds behind icons and chips. */
export function tint(hex: string, alpha: number): string {
    return hex + Math.round(alpha * 255).toString(16).padStart(2, "0");
}
