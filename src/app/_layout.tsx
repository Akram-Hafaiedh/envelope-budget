import {
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    useFonts,
} from "@expo-google-fonts/manrope";
import { Stack } from "expo-router";

export default function RootLayout() {
    const [loaded, error] = useFonts({ Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });

    // If the font cannot load, carry on with the system font instead of a blank screen.
    if (!loaded && !error) return null;

    return <Stack screenOptions={{ headerTitle: "Envelope Budget" }} />;
}
