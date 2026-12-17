import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { TopBar } from "../components/TopBar";
import { CURRENCIES, findCurrency } from "../core/currency";
import { useProfile } from "../hooks/useProfile";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";
import { localizeError, MessageKey } from "../i18n";
import { saveProfile } from "../lib/profileStore";

/** Pick the currency shown next to amounts. It only changes the label and the decimals; nothing is converted. */
export default function CurrencyScreen() {
    const c = useTheme();
    const money = useMoney();
    const { t } = useT();
    const currencyName = (code: string) => (findCurrency(code) ? t(`cur.${code}` as MessageKey) : code);
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const profile = useProfile();
    const [error, setError] = useState<string | null>(null);

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/profile");
    }

    async function choose(code: string) {
        if (code === profile.currency) return;
        setError(null);
        const result = await saveProfile({ currency: code });
        if (!result.ok) setError(localizeError(result.error));
    }

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}>
                <TopBar icon="back" onPress={close} title={t("currency.title")} />

                {!profile.signedIn ? (
                    <Text style={[styles.hint, { color: c.muted }]}>{t("currency.signInNote")}</Text>
                ) : null}

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    {CURRENCIES.map((cur, index) => {
                        const active = cur.code === profile.currency;
                        return (
                            <PressableScale
                                key={cur.code}
                                onPress={() => choose(cur.code)}
                                disabled={!profile.signedIn}
                                style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: c.track }]}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={`${currencyName(cur.code)} (${cur.code})`}
                            >
                                <View style={[styles.code, { backgroundColor: tint(c.accent, active ? 0.18 : 0.08) }]}>
                                    <Text style={[styles.codeText, { color: c.accent }]}>{cur.code}</Text>
                                </View>
                                <Text style={[styles.name, { color: c.text, fontFamily: active ? fonts.extrabold : fonts.bold }]} numberOfLines={1}>
                                    {currencyName(cur.code)}
                                </Text>
                                {active ? <Icon name="check" color={c.accent} size={20} strokeWidth={2.6} /> : null}
                            </PressableScale>
                        );
                    })}
                </View>

                {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}
                <Text style={[styles.hint, { color: c.muted }]}>
                    {t("currency.note", { example: money.format(12500) })}
                </Text>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { paddingHorizontal: 20, gap: 16 },
    card: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
    code: { width: 52, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    codeText: { fontSize: 13, fontFamily: fonts.extrabold, letterSpacing: 0.4 },
    name: { flex: 1, minWidth: 0, fontSize: 15 },
    hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
    error: { fontSize: 13, fontFamily: fonts.bold },
});
