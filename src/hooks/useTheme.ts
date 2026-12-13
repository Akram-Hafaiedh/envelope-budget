import { useEffect, useState } from "react";
import { Platform, useColorScheme } from "react-native";

const palettes = {
    light: { bg: "#f4f6f4", card: "#ffffff", text: "#1b2420", muted: "#68736d", track: "#e1e6e2", accent: "#1f7a5c", onAccent: "#ffffff", ok: "#2f9e6f", warning: "#c9801a", over: "#d64545" },
    dark: { bg: "#111614", card: "#1a211e", text: "#e7ece8", muted: "#93a099", track: "#2a332f", accent: "#4ec79b", onAccent: "#0b1a14", ok: "#4ec79b", warning: "#f0a24a", over: "#ef6b6b" },
};

export type Theme = (typeof palettes)["light"];

export function useTheme(): Theme {
    const scheme = useColorScheme();
    // On web SSR, the server has no color-scheme media query and always renders light.
    // Defer dark-mode switching until after hydration to avoid a mismatch.
    const [mounted, setMounted] = useState(Platform.OS !== "web");

    useEffect(() => {
        setMounted(true);
    }, []);

    return palettes[mounted && scheme === "dark" ? "dark" : "light"];
}
