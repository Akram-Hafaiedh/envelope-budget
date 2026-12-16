import { StyleSheet, Text } from "react-native";

import { fonts, useTheme } from "../hooks/useTheme";
import { PressableScale } from "./PressableScale";

/** The big green pill at the bottom of a form. */
export function PrimaryButton({
    label,
    onPress,
    busy = false,
}: {
    label: string;
    onPress: () => void;
    busy?: boolean;
}) {
    const c = useTheme();
    return (
        <PressableScale
            haptic
            onPress={onPress}
            disabled={busy}
            style={[styles.button, { backgroundColor: c.accent, shadowColor: c.accent, opacity: busy ? 0.6 : 1 }]}
            accessibilityRole="button"
        >
            <Text style={[styles.text, { color: c.onAccent }]}>{busy ? "Saving..." : label}</Text>
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    button: {
        height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center",
        shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6,
    },
    text: { fontSize: 16, fontFamily: fonts.extrabold },
});
