import { Link, Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GradientFill } from "../components/GradientFill";
import { HeroBar } from "../components/HeroBar";
import { Icon } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { chipFor, StatusChip } from "../components/StatusChip";
import { TopBar } from "../components/TopBar";
import { expenseDateLabel, monthTitle, perDayLeft } from "../core/dates";
import { envelopeLook } from "../core/envelopeLook";
import { expensesInMonth, monthStatuses, paceAlert } from "../core/envelopes";
import { useBudget } from "../hooks/useBudget";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";

/** One envelope: how much is left and the expenses of this month. Opened with ?id=... */
export default function EnvelopeScreen() {
    const c = useTheme();
    const money = useMoney();
    const { t, lang } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const { envelopes, expenses, today, month } = useBudget();

    function back() {
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    const status = monthStatuses(envelopes, expenses, month).find((s) => s.id === id);

    if (!status) {
        return (
            <View style={[styles.screen, { backgroundColor: c.bg, paddingTop: insets.top + 14, paddingHorizontal: 20, gap: 18 }]}>
                <Stack.Screen options={{ headerShown: false }} />
                <TopBar icon="back" onPress={back} title="" />
                <Text style={[styles.muted, { color: c.muted }]}>{t("detail.notAvailable")}</Text>
            </View>
        );
    }

    const look = envelopeLook(status.name);
    const hue = c.hues[look.hue];
    const fast = paceAlert(status, today);
    const chip = chipFor(status, fast, c, t);
    const over = status.remaining < 0;
    const barColor = over ? c.over : status.level === "warning" ? c.warning : c.accent;
    const list = expensesInMonth(expenses, month)
        .filter((e) => e.envelopeId === status.id)
        .sort((a, b) => b.date.localeCompare(a.date));

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 132 }]}>
                <TopBar
                    icon="back"
                    onPress={back}
                    title={monthTitle(month, lang)}
                    right={
                        <Link
                            href={{ pathname: "/edit-envelope", params: { id: status.id } }}
                            style={[styles.editLink, { color: c.accent }]}
                            accessibilityRole="button"
                        >
                            Edit
                        </Link>
                    }
                />

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    <View style={styles.titleRow}>
                        <View style={[styles.iconTile, { backgroundColor: tint(hue, 0.18) }]}>
                            <Icon name={look.icon} color={hue} size={26} />
                        </View>
                        <View style={styles.titleText}>
                            <Text style={[styles.name, { color: c.text }]} numberOfLines={2}>
                                {status.name}
                            </Text>
                            {chip ? <StatusChip chip={chip} /> : null}
                        </View>
                    </View>

                    <View style={styles.leftBlock}>
                        <View style={styles.leftRow}>
                            <Text
                                style={[styles.left, { color: over ? c.over : c.text }]}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.45}
                                accessibilityLabel={over ? t("status.overBudget", { amount: money.format(-status.remaining) }) : t("status.left", { amount: money.format(status.remaining) })}
                            >
                                {money.plain(Math.abs(status.remaining))}
                            </Text>
                            <Text style={[styles.leftUnit, { color: over ? c.over : c.muted }]}>{over ? t("status.unitOver", { code: money.code }) : t("status.unitLeft", { code: money.code })}</Text>
                        </View>
                        <HeroBar percent={status.usedPercent} fill={barColor} track={c.track} />
                    </View>

                    <View style={styles.tiles}>
                        <Figure label={t("detail.budget")} value={money.plain(status.budgeted)} />
                        <Figure label={t("detail.spent")} value={money.plain(status.spent)} />
                        <Figure label={t("detail.perDay")} value={money.plain(perDayLeft(status.remaining, today))} />
                    </View>
                    {status.carriedIn > 0 ? (
                        <Text style={[styles.carriedNote, { color: c.muted }]}>
                            {t("detail.carried", { amount: money.plain(status.carriedIn), code: money.code })}
                        </Text>
                    ) : null}
                </View>

                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: c.text }]}>{t("detail.expenses")}</Text>
                    <Text style={[styles.muted, { color: c.muted }]}>{t("detail.countThisMonth", { count: list.length })}</Text>
                </View>

                {list.length === 0 ? (
                    <View style={[styles.emptyCard, { backgroundColor: c.card, borderColor: c.track }]}>
                        <Text style={[styles.emptyTitle, { color: c.text }]}>{t("detail.nothingYet")}</Text>
                        <Text style={[styles.muted, { color: c.muted, textAlign: "center" }]}>
                            {t("detail.emptyBody", { name: status.name })}
                        </Text>
                    </View>
                ) : (
                    <View style={[styles.list, { backgroundColor: c.card, borderColor: c.track }]}>
                        {list.map((e, index) => (
                            <Pressable
                                key={e.id}
                                onPress={() => router.push({ pathname: "/edit-expense", params: { id: e.id } })}
                                style={({ pressed }) => [
                                    styles.row,
                                    index > 0 && { borderTopWidth: 1, borderTopColor: c.track },
                                    pressed && { backgroundColor: tint(c.accent, 0.08) },
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={t("detail.editExpenseA11y", { name: e.note ?? status.name })}
                            >
                                <View style={styles.rowText}>
                                    <Text style={[styles.rowNote, { color: c.text }]} numberOfLines={1}>
                                        {e.note ?? status.name}
                                    </Text>
                                    <Text style={[styles.rowDate, { color: c.muted }]}>{expenseDateLabel(e.date, today, lang)}</Text>
                                </View>
                                <Text style={[styles.rowAmount, { color: c.text }]}>{money.plain(e.amount)}</Text>
                            </Pressable>
                        ))}
                    </View>
                )}
            </ScrollView>

            <View style={[styles.fabZone, { paddingBottom: insets.bottom + 18 }]} pointerEvents="box-none">
                <View style={styles.fade} pointerEvents="none">
                    <GradientFill
                        vertical
                        stops={[
                            { offset: 0, color: c.bg, opacity: 0 },
                            { offset: 0.72, color: c.bg, opacity: 1 },
                        ]}
                    />
                </View>
                <PressableScale
                    haptic
                    onPress={() => router.push({ pathname: "/add-expense", params: { envelope: status.id } })}
                    style={[styles.fab, { backgroundColor: c.accent, shadowColor: c.accent }]}
                    accessibilityRole="button"
                    accessibilityLabel={t("detail.addToA11y", { name: status.name })}
                >
                    <Icon name="plus" color={c.onAccent} size={20} strokeWidth={2.4} />
                    <Text style={[styles.fabText, { color: c.onAccent }]} numberOfLines={1}>
                        {t("detail.addTo", { name: status.name })}
                    </Text>
                </PressableScale>
            </View>
        </View>
    );
}

function Figure({ label, value }: { label: string; value: string }) {
    const c = useTheme();
    return (
        <View style={[styles.figure, { backgroundColor: c.bg }]}>
            <Text style={[styles.figureLabel, { color: c.muted }]}>{label}</Text>
            <Text style={[styles.figureValue, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    carriedNote: { fontSize: 12, fontFamily: fonts.semibold },
    screen: { flex: 1 },
    content: { paddingHorizontal: 20, gap: 18 },
    editLink: { fontSize: 14, fontFamily: fonts.bold, textAlign: "right" },
    card: { borderRadius: 28, borderWidth: 1, padding: 20, gap: 16 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 14 },
    iconTile: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    titleText: { flex: 1, minWidth: 0, gap: 5, alignItems: "flex-start" },
    name: { fontSize: 22, lineHeight: 26, fontFamily: fonts.extrabold, letterSpacing: -0.2 },
    leftBlock: { gap: 10 },
    leftRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
    left: { fontSize: 40, lineHeight: 48, fontFamily: fonts.extrabold, letterSpacing: -1.2, fontVariant: ["tabular-nums"], flexShrink: 1 },
    leftUnit: { fontSize: 15, fontFamily: fonts.bold },
    tiles: { flexDirection: "row", gap: 10 },
    figure: { flex: 1, minWidth: 0, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
    figureLabel: { fontSize: 11, fontFamily: fonts.bold },
    figureValue: { fontSize: 15, fontFamily: fonts.extrabold, fontVariant: ["tabular-nums"] },
    sectionHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 8 },
    sectionTitle: { fontSize: 18, fontFamily: fonts.extrabold, letterSpacing: -0.2 },
    muted: { fontSize: 13, fontFamily: fonts.bold },
    list: { borderRadius: 22, borderWidth: 1, overflow: "hidden" },
    row: { minHeight: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 18, paddingVertical: 10 },
    rowText: { flex: 1, minWidth: 0, gap: 2 },
    rowNote: { fontSize: 15, fontFamily: fonts.bold },
    rowDate: { fontSize: 12, fontFamily: fonts.semibold },
    rowAmount: { fontSize: 15, fontFamily: fonts.extrabold, fontVariant: ["tabular-nums"] },
    emptyCard: { borderRadius: 22, borderWidth: 1, padding: 22, gap: 6, alignItems: "center" },
    emptyTitle: { fontSize: 16, fontFamily: fonts.bold },
    fabZone: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingTop: 40 },
    fade: { position: "absolute", left: 0, right: 0, bottom: 0, top: 0 },
    fab: {
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
        width: 260, height: 58, borderRadius: 29, paddingHorizontal: 20,
        shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6,
    },
    fabText: { fontSize: 16, fontFamily: fonts.extrabold, flexShrink: 1 },
});
