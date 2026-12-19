import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { PrimaryButton } from "../components/PrimaryButton";
import { TopBar } from "../components/TopBar";
import { monthTitle } from "../core/dates";
import { amountToText, validateIncome } from "../core/envelopeForm";
import { unassigned } from "../core/envelopes";
import { useBudget } from "../hooks/useBudget";
import { fonts, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";
import { localizeError, monthName } from "../i18n";
import { setIncome } from "../lib/budgetStore";

/** Removes the browser's focus outline on web. Has no effect on the phone. */
const noOutline = Platform.select({ web: { outlineStyle: "none" } }) as object | undefined;

/** The income of the current month. */
export default function EditIncomeScreen() {
    const c = useTheme();
    const money = useMoney();
    const { t, lang } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { envelopes, income, month, source } = useBudget();

    const [text, setText] = useState(income > 0 ? amountToText(income) : "");
    const [incomeThisMonthOnly, setIncomeThisMonthOnly] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const entered = validateIncome(text);
    const total = entered.ok ? entered.income : income;
    const assigned = envelopes.reduce((sum, e) => sum + e.budgeted, 0);
    const free = unassigned(total, envelopes);
    const percent = total > 0 ? Math.round((assigned * 100) / total) : 0;
    const over = free < 0;

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    async function save() {
        if (busy) return;
        const result = validateIncome(text);
        if (!result.ok) {
            setError(result.error);
            return;
        }
        setBusy(true);
        setError(null);
        const saved = await setIncome(result.income, { incomeThisMonthOnly });
        setBusy(false);
        if (!saved.ok) {
            setError(t("common.couldNotSave", { error: localizeError(saved.error) }));
            return;
        }
        close();
    }

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false, presentation: "modal" }} />
            <ScrollView
                contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 16) + 12, paddingBottom: insets.bottom + 24 }]}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
            >
                <TopBar icon="close" onPress={close} title={t("income.title")} />

                <View style={styles.amountBlock}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("income.for", { month: monthTitle(month, lang) })}</Text>
                    <View style={styles.amountRow}>
                        <TextInput
                            style={[styles.amountInput, { color: c.text }, noOutline]}
                            value={text}
                            onChangeText={(text) => {
                                setText(text);
                                setError(null);
                            }}
                            placeholder={money.plain(0)}
                            placeholderTextColor={c.track}
                            keyboardType="decimal-pad"
                            selectionColor={c.accent}
                            autoFocus
                            accessibilityLabel={t("income.a11y", { code: money.code })}
                        />
                        <Text style={[styles.unit, { color: c.muted }]}>{money.code}</Text>
                    </View>
                    {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}
                </View>

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    <View style={styles.cardHeader}>
                        <Text style={[styles.cardTitle, { color: c.text }]}>{t("income.where")}</Text>
                        <Text style={[styles.cardPercent, { color: over ? c.over : c.accent }]}>
                            {total > 0 ? t("income.percent", { percent }) : t("income.nothing")}
                        </Text>
                    </View>
                    <View style={[styles.bar, { backgroundColor: c.track }]}>
                        <View style={{ width: `${Math.min(100, percent)}%`, height: "100%", backgroundColor: over ? c.over : c.accent }} />
                    </View>
                    <View style={styles.legend}>
                        <View style={styles.legendRow}>
                            <View style={styles.legendLabel}>
                                <View style={[styles.swatch, { backgroundColor: over ? c.over : c.accent }]} />
                                <Text style={[styles.legendText, { color: c.muted }]}>
                                    {envelopes.length === 1 ? t("income.inOne") : t("income.inMany", { count: envelopes.length })}
                                </Text>
                            </View>
                            <Text style={[styles.legendValue, { color: c.text }]}>{money.plain(assigned)}</Text>
                        </View>
                        <View style={styles.legendRow}>
                            <View style={styles.legendLabel}>
                                <View style={[styles.swatch, styles.swatchEmpty, { backgroundColor: c.track, borderColor: c.muted }]} />
                                <Text style={[styles.legendText, { color: over ? c.over : c.muted }]}>
                                    {over ? t("home.overAssigned") : t("income.notAssigned")}
                                </Text>
                            </View>
                            <Text style={[styles.legendValue, { color: over ? c.over : c.text }]}>{money.plain(Math.abs(free))}</Text>
                        </View>
                    </View>
                </View>

                {source === "synced" ? (
                    <View style={styles.scopeBlock}>
                        <Text style={[styles.label, { color: c.muted, textAlign: "center" }]}>{t("env.budgetScope")}</Text>
                        <View style={styles.scopeRow}>
                            {(
                                [
                                    [false, t("env.budgetFromNow")],
                                    [true, t("env.budgetThisMonth")],
                                ] as const
                            ).map(([only, label]) => {
                                const active = incomeThisMonthOnly === only;
                                return (
                                    <PressableScale
                                        key={label}
                                        onPress={() => setIncomeThisMonthOnly(only)}
                                        style={[
                                            styles.scopeChip,
                                            { backgroundColor: active ? c.accent : c.card, borderColor: active ? c.accent : c.track },
                                        ]}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: active }}
                                    >
                                        <Text style={[styles.scopeChipText, { color: active ? c.onAccent : c.text }]}>{label}</Text>
                                    </PressableScale>
                                );
                            })}
                        </View>
                    </View>
                ) : null}

                <View style={styles.infoRow}>
                    <Icon name="calendar" color={c.muted} size={18} strokeWidth={2} />
                    <Text style={[styles.info, { color: c.muted }]}>
                        {t("income.info", { month: monthName(lang, Number(month.split("-")[1])) })}
                    </Text>
                </View>

                <View style={styles.footer}>
                    <PrimaryButton label={t("income.save")} onPress={save} busy={busy} />
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: 20, gap: 26 },
    amountBlock: { alignItems: "center", gap: 8, paddingTop: 6 },
    label: { fontSize: 13, fontFamily: fonts.bold },
    amountRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    amountInput: { fontSize: 52, lineHeight: 66, fontFamily: fonts.extrabold, letterSpacing: -1.5, width: 230, textAlign: "center", paddingVertical: 0, fontVariant: ["tabular-nums"] },
    unit: { fontSize: 18, fontFamily: fonts.bold },
    error: { fontSize: 13, fontFamily: fonts.semibold },
    card: { padding: 20, borderRadius: 24, borderWidth: 1, gap: 16 },
    cardHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
    cardTitle: { fontSize: 15, fontFamily: fonts.extrabold },
    cardPercent: { fontSize: 13, fontFamily: fonts.bold },
    bar: { height: 12, borderRadius: 6, overflow: "hidden" },
    legend: { gap: 10 },
    legendRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    legendLabel: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
    legendText: { fontSize: 14, fontFamily: fonts.semibold },
    legendValue: { fontSize: 14, fontFamily: fonts.extrabold, fontVariant: ["tabular-nums"] },
    swatch: { width: 10, height: 10, borderRadius: 3 },
    swatchEmpty: { borderWidth: 1 },
    scopeBlock: { alignItems: "center", gap: 10 },
    scopeRow: { flexDirection: "row", gap: 8, alignSelf: "stretch" },
    scopeChip: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    scopeChipText: { fontSize: 13, fontFamily: fonts.bold },
    infoRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
    info: { flex: 1, fontSize: 13, lineHeight: 19, fontFamily: fonts.semibold },
    footer: { marginTop: "auto", paddingTop: 8 },
});
