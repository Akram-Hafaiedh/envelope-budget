import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { TopBar } from "../components/TopBar";
import { envelopeLook } from "../core/envelopeLook";
import { useBudget } from "../hooks/useBudget";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";
import { localizeError } from "../i18n";
import { restoreEnvelope } from "../lib/budgetStore";

/** Envelopes that were archived. Restoring one puts it back on the home list. */
export default function ArchivedScreen() {
    const c = useTheme();
    const money = useMoney();
    const { t } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { archived } = useBudget();
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    async function restore(id: string) {
        if (busyId) return;
        setBusyId(id);
        setError(null);
        const done = await restoreEnvelope(id);
        setBusyId(null);
        if (!done.ok) setError(localizeError(done.error));
    }

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}>
                <TopBar icon="back" onPress={close} title={t("archived.title")} />
                {archived.length === 0 ? (
                    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                        <Text style={[styles.name, { color: c.text }]}>{t("archived.none")}</Text>
                        <Text style={[styles.hint, { color: c.muted }]}>
                            {t("archived.noneBody")}
                        </Text>
                    </View>
                ) : (
                    <View style={styles.list}>
                        {archived.map((e) => {
                            const look = envelopeLook(e.name);
                            const hue = c.hues[look.hue];
                            return (
                                <View key={e.id} style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.track }]}>
                                    <View style={[styles.icon, { backgroundColor: tint(hue, 0.14) }]}>
                                        <Icon name={look.icon} color={hue} size={22} strokeWidth={1.9} />
                                    </View>
                                    <View style={styles.text}>
                                        <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
                                            {e.name}
                                        </Text>
                                        <Text style={[styles.hint, { color: c.muted }]}>{t("archived.eachMonth", { amount: money.plain(e.budgeted), code: money.code })}</Text>
                                    </View>
                                    <PressableScale
                                        haptic
                                        onPress={() => restore(e.id)}
                                        disabled={busyId !== null}
                                        style={[styles.restore, { borderColor: c.accent, opacity: busyId === e.id ? 0.5 : 1 }]}
                                        accessibilityRole="button"
                                        accessibilityLabel={t("archived.restoreA11y", { name: e.name })}
                                    >
                                        <Text style={[styles.restoreText, { color: c.accent }]}>{t("archived.restore")}</Text>
                                    </PressableScale>
                                </View>
                            );
                        })}
                    </View>
                )}
                {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { paddingHorizontal: 20, gap: 18 },
    list: { gap: 12 },
    card: { padding: 16, borderRadius: 20, borderWidth: 1, gap: 4 },
    row: { flexDirection: "row", alignItems: "center", gap: 14 },
    icon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
    text: { flex: 1, minWidth: 0, gap: 2 },
    name: { fontSize: 16, fontFamily: fonts.extrabold },
    hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold, fontVariant: ["tabular-nums"] },
    restore: { height: 38, paddingHorizontal: 16, borderRadius: 19, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
    restoreText: { fontSize: 14, fontFamily: fonts.extrabold },
    error: { fontSize: 13, fontFamily: fonts.bold },
});
