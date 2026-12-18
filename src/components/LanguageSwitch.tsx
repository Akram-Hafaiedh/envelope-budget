import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, useTheme } from "../hooks/useTheme";
import { useT } from "../hooks/useT";
import { LANGUAGES } from "../i18n";
import { setLanguagePreference } from "../lib/languageStore";

/** English / Français switch for screens shown before sign-in. The choice stays on this phone. */
export function LanguageSwitch({ onDark = false }: { onDark?: boolean }) {
    const c = useTheme();
    const { lang } = useT();
    return (
        <View style={styles.row}>
            {LANGUAGES.map((l) => {
                const active = l.code === lang;
                return (
                    <Pressable
                        key={l.code}
                        onPress={() => void setLanguagePreference(l.code)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={l.name}
                    >
                        <Text
                            style={[
                                styles.text,
                                { color: active ? (onDark ? "#FFFFFF" : c.accent) : onDark ? "rgba(255,255,255,0.7)" : c.muted },
                                { fontFamily: active ? fonts.extrabold : fonts.bold },
                            ]}
                        >
                            {l.name}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: "row", justifyContent: "center", gap: 20 },
    text: { fontSize: 13 },
});
