import { Stack, useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { TopBar } from "../components/TopBar";
import { useLanguage, useT } from "../hooks/useT";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { LANGUAGES, LangPref } from "../i18n";
import { setLanguagePreference } from "../lib/languageStore";

/** Pick the language of the app. It is saved on this phone, so it also works before you sign in. */
export default function LanguageScreen() {
    const c = useTheme();
    const { t } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { preference } = useLanguage();

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/profile");
    }

    const options: { value: LangPref; label: string; hint?: string }[] = [
        { value: "system", label: t("language.system"), hint: t("language.systemHint") },
        ...LANGUAGES.map((l) => ({ value: l.code, label: l.name })),
    ];

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}>
                <TopBar icon="back" onPress={close} title={t("language.title")} />

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    {options.map((option, index) => {
                        const active = option.value === preference;
                        return (
                            <PressableScale
                                key={option.value}
                                onPress={() => void setLanguagePreference(option.value)}
                                style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: c.track }]}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={option.label}
                            >
                                <View style={[styles.badge, { backgroundColor: tint(c.accent, active ? 0.18 : 0.08) }]}>
                                    <Text style={[styles.badgeText, { color: c.accent }]}>
                                        {option.value === "system" ? "AUTO" : option.value.toUpperCase()}
                                    </Text>
                                </View>
                                <View style={styles.text}>
                                    <Text style={[styles.name, { color: c.text, fontFamily: active ? fonts.extrabold : fonts.bold }]}>
                                        {option.label}
                                    </Text>
                                    {option.hint ? <Text style={[styles.hint, { color: c.muted }]}>{option.hint}</Text> : null}
                                </View>
                                {active ? <Icon name="check" color={c.accent} size={20} strokeWidth={2.6} /> : null}
                            </PressableScale>
                        );
                    })}
                </View>

                <Text style={[styles.hint, { color: c.muted }]}>{t("language.note")}</Text>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { paddingHorizontal: 20, gap: 16 },
    card: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
    badge: { width: 52, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    badgeText: { fontSize: 12, fontFamily: fonts.extrabold, letterSpacing: 0.4 },
    text: { flex: 1, minWidth: 0, gap: 2 },
    name: { fontSize: 15 },
    hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
});
