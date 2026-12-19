import {
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    useFonts,
} from "@expo-google-fonts/manrope";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack } from "expo-router";
import { useEffect } from "react";

import { useProfile } from "../hooks/useProfile";
import { useLanguage } from "../hooks/useT";
import { hydrateLanguage } from "../lib/languageStore";
import { hydrateNumberFormat } from "../lib/numberFormatStore";
import { hydrateProfile } from "../lib/profileStore";
import { ensureSync } from "../lib/sync";

export default function RootLayout() {
    const [loaded, error] = useFonts({ Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
    const { hydrated } = useProfile();
    const language = useLanguage();

    useEffect(() => {
        // Read the saved theme before the first screen, so a person who chose dark never sees a light flash.
        void hydrateProfile(AsyncStorage);
        void hydrateLanguage(AsyncStorage);
        void hydrateNumberFormat(AsyncStorage);
        ensureSync();
    }, []);

    // If the font cannot load, carry on with the system font instead of a blank screen.
    if ((!loaded && !error) || !hydrated || !language.hydrated) return null;

    return <Stack screenOptions={{ headerTitle: "Envelope Budget" }} />;
}
