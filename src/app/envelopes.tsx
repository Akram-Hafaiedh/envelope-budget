import { Link, Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BlurBackdrop } from "../components/BlurBackdrop";
import { CloseBadge } from "../components/CloseBadge";
import { GradientFill } from "../components/GradientFill";
import { HeroBar } from "../components/HeroBar";
import { Icon } from "../components/Icon";
import { MonthPicker } from "../components/MonthPicker";
import { PressableScale } from "../components/PressableScale";
import { chipFor, StatusChip } from "../components/StatusChip";
import { Ring } from "../components/Ring";
import { dayTitle, daysLeftInMonth, expenseDateLabel, monthTitle } from "../core/dates";
import { nextMonth, previousMonth } from "../core/months";
import { monthShort } from "../i18n";
import { initialOf, shownName } from "../core/profile";
import { envelopeLook } from "../core/envelopeLook";
import {
    expensesInMonth,
    monthStatuses,
    paceAlert,
    totals,
    unassigned,
} from "../core/envelopes";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { useBudget } from "../hooks/useBudget";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";
import { refresh, viewMonth } from "../lib/budgetStore";

export default function EnvelopesScreen() {
    const c = useTheme();
    const money = useMoney();
    const { t, lang } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { envelopes, archived, expenses, income, today, month, realMonth, source, loading, error } = useBudget();
    const { session, isConfigured } = useAuth();
    const profile = useProfile();
    const statuses = monthStatuses(envelopes, expenses, month);
    const sum = totals(statuses);
    const free = unassigned(income, envelopes);
    const spentPercent = sum.budgeted > 0 ? (sum.spent * 100) / sum.budgeted : 0;
    const recent = expensesInMonth(expenses, month)
        .filter((e) => envelopes.some((x) => x.id === e.envelopeId))
        .reverse()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6);
    const waiting = source === "synced" && loading && envelopes.length === 0;
    const isEmpty = !waiting && envelopes.length === 0;
    const [pickingMonth, setPickingMonth] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView
                contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 132 }]}
                refreshControl={
                    source === "synced" ? <RefreshControl refreshing={loading} onRefresh={() => refresh()} /> : undefined
                }
            >
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        <Text style={[styles.date, { color: c.muted }]}>
                            {month === realMonth ? t("home.today", { date: dayTitle(today, lang) }) : month < realMonth ? t("home.pastMonth") : t("home.futureMonth")}
                        </Text>
                        {source === "synced" ? (
                            <PressableScale
                                onPress={() => setPickingMonth(true)}
                                accessibilityRole="button"
                                accessibilityLabel={t("home.pickMonth")}
                            >
                                <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
                                    {monthTitle(month, lang)}
                                </Text>
                            </PressableScale>
                        ) : (
                            <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
                                {monthTitle(month, lang)}
                            </Text>
                        )}
                    </View>
                    <View style={styles.headerRight}>
                        <View style={[styles.syncChip, { backgroundColor: c.card, borderColor: c.track }]}>
                            <View style={[styles.dot, { backgroundColor: source === "synced" ? c.accent : c.muted }]} />
                            <Text style={[styles.syncText, { color: c.muted }]} numberOfLines={1}>
                                {source === "synced" ? t("home.synced") : t("home.sample")}
                            </Text>
                        </View>
                        {session ? (
                            <PressableScale
                                haptic
                                onPress={() => router.push("/profile")}
                                style={[styles.avatar, { backgroundColor: tint(c.accent, 0.16) }]}
                                accessibilityRole="button"
                                accessibilityLabel={t("home.profile")}
                            >
                                <Text style={[styles.avatarText, { color: c.accent }]}>
                                    {initialOf(shownName(profile.displayName, session.user.email))}
                                </Text>
                            </PressableScale>
                        ) : null}
                    </View>
                </View>

                {source === "synced" ? (
                    <View style={styles.monthRow}>
                        <PressableScale
                            onPress={() => void viewMonth(previousMonth(month))}
                            style={[styles.monthButton, { backgroundColor: c.card, borderColor: c.track }]}
                            accessibilityRole="button"
                            accessibilityLabel={t("home.goPrev", { month: monthTitle(previousMonth(month), lang) })}
                        >
                            <View style={styles.flip}>
                                <Icon name="chevron" color={c.muted} size={14} strokeWidth={2.6} />
                            </View>
                            <Text style={[styles.monthButtonText, { color: c.muted }]}>{monthShort(lang, Number(previousMonth(month).slice(5)))}</Text>
                        </PressableScale>
                        {month !== realMonth ? (
                            <PressableScale
                                onPress={() => void viewMonth(realMonth)}
                                style={[styles.nowPill, { backgroundColor: tint(c.accent, 0.14) }]}
                                accessibilityRole="button"
                            >
                                <Text style={[styles.monthButtonText, { color: c.accent }]}>{t("home.backToNow")}</Text>
                            </PressableScale>
                        ) : null}
                        <PressableScale
                            onPress={() => void viewMonth(nextMonth(month))}
                            style={[styles.monthButton, { backgroundColor: c.card, borderColor: c.track }]}
                            accessibilityRole="button"
                            accessibilityLabel={t("home.goPrev", { month: monthTitle(nextMonth(month), lang) })}
                        >
                            <Text style={[styles.monthButtonText, { color: c.muted }]}>{monthShort(lang, Number(nextMonth(month).slice(5)))}</Text>
                            <Icon name="chevron" color={c.muted} size={14} strokeWidth={2.6} />
                        </PressableScale>
                    </View>
                ) : null}

                {error ? (
                    <View style={[styles.notice, { backgroundColor: tint(c.over, 0.12) }]}>
                        <Text style={[styles.noticeText, { color: c.over }]}>{t("home.loadError", { error })}</Text>
                        <Pressable onPress={() => refresh()} accessibilityRole="button">
                            <Text style={[styles.noticeText, { color: c.accent }]}>{t("home.retry")}</Text>
                        </Pressable>
                    </View>
                ) : null}

                <View style={styles.hero}>
                    <GradientFill stops={[{ offset: 0, color: c.heroA }, { offset: 1, color: c.heroB }]} />
                    <View style={styles.heroTop}>
                        <Text style={styles.heroLabel}>{t("home.leftToSpend")}</Text>
                        <View style={styles.heroAmountRow}>
                            <Text
                                style={styles.heroAmount}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.45}
                                accessibilityLabel={t("home.leftToSpendA11y", { amount: money.format(sum.remaining) })}
                            >
                                {money.plain(sum.remaining)}
                            </Text>
                            <Text style={styles.heroUnit}>{money.code}</Text>
                        </View>
                    </View>
                    <View style={styles.heroBarBlock}>
                        <HeroBar percent={spentPercent} fill="#FFFFFF" track="rgba(255,255,255,0.2)" />
                        <View style={styles.heroBarLabels}>
                            <Text style={styles.heroSmall} numberOfLines={1}>{t("home.spentOf", { amount: money.plain(sum.spent) })}</Text>
                            <Text style={styles.heroSmall} numberOfLines={1}>{t("home.ofBudgeted", { amount: money.plain(sum.budgeted) })}</Text>
                        </View>
                    </View>
                    <View style={styles.tiles}>
                        <PressableScale
                            haptic
                            style={styles.tile}
                            onPress={() => router.push("/edit-income")}
                            accessibilityRole="button"
                            accessibilityLabel={t("home.incomeA11y", { amount: money.format(income) })}
                        >
                            <View style={styles.tileLabelRow}>
                                <Text style={styles.tileLabel}>{t("home.income")}</Text>
                                <Icon name="chevron" color={WHITE_SOFT} size={13} strokeWidth={2.6} />
                            </View>
                            <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{money.plain(income)}</Text>
                        </PressableScale>
                        <PressableScale
                            haptic
                            style={styles.tile}
                            onPress={() => setInfoOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel={t("home.unassignedA11y")}
                        >
                            <View style={styles.tileLabelRow}>
                                <Text style={styles.tileLabel}>{free < 0 ? t("home.overAssigned") : t("home.unassigned")}</Text>
                                <Icon name="info" color={WHITE_SOFT} size={12} strokeWidth={2.4} />
                            </View>
                            <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{money.plain(Math.abs(free))}</Text>
                        </PressableScale>
                        <View style={styles.tile}>
                            <Text style={styles.tileLabel}>{t("home.daysLeft")}</Text>
                            <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{daysLeftInMonth(today)}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: c.text }]}>{t("home.envelopes")}</Text>
                    {waiting ? null : (
                        <Link href="/edit-envelope" style={[styles.sectionLink, { color: c.accent }]} accessibilityRole="button">
                            {t("home.addEnvelope")}
                        </Link>
                    )}
                </View>

                {waiting ? <Text style={[styles.hint, { color: c.muted }]}>{t("home.loading")}</Text> : null}

                {isEmpty ? (
                    <View style={styles.empty}>
                        <View style={[styles.emptyIcon, { backgroundColor: tint(c.accent, 0.14) }]}>
                            <Icon name="envelope" color={c.accent} size={40} strokeWidth={1.7} />
                        </View>
                        <Text style={[styles.emptyTitle, { color: c.text }]}>{t("home.emptyTitle")}</Text>
                        <Text style={[styles.emptyText, { color: c.muted }]}>
                            {t("home.emptyBody")}
                        </Text>
                        <Link href="/edit-income" style={[styles.emptyButton, { backgroundColor: c.accent, color: c.onAccent }]} accessibilityRole="button">
                            {t("home.setIncome")}
                        </Link>
                    </View>
                ) : null}

                <View style={styles.list}>
                    {statuses.map((s, index) => {
                        const look = envelopeLook(s.name);
                        const hue = c.hues[look.hue];
                        const fast = paceAlert(s, today);
                        const chip = chipFor(s, fast, c, t);
                        const done = s.budgeted > 0 && s.remaining === 0;
                        const ringColor = s.level === "over" ? c.over : done ? c.accent : s.level === "warning" ? c.warning : c.accent;
                        return (
                            <Animated.View key={s.id} entering={FadeInDown.delay(Math.min(index, 8) * 45).duration(380)}>
                                <PressableScale
                                    haptic
                                    onPress={() => router.push({ pathname: "/envelope", params: { id: s.id } })}
                                    style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("home.envelopeA11y", {
                                        name: s.name,
                                        status:
                                            s.remaining < 0
                                                ? t("status.over", { amount: money.format(-s.remaining) })
                                                : t("status.left", { amount: money.format(s.remaining) }),
                                    })}
                                >
                                    <View style={[styles.iconTile, { backgroundColor: tint(hue, 0.18) }]}>
                                        <Icon name={look.icon} color={hue} size={24} />
                                    </View>
                                    <View style={styles.cardText}>
                                        <Text style={[styles.cardName, { color: c.text }]} numberOfLines={1}>
                                            {s.name}
                                        </Text>
                                        <View style={styles.cardSub}>
                                            <Text
                                                style={[
                                                    styles.cardLeft,
                                                    s.remaining < 0
                                                        ? { color: c.over, fontFamily: fonts.bold }
                                                        : { color: c.muted },
                                                ]}
                                            >
                                                {s.remaining < 0
                                                    ? t("status.over", { amount: money.plain(-s.remaining) })
                                                    : t("status.left", { amount: money.plain(s.remaining) })}
                                            </Text>
                                            {chip ? <StatusChip chip={chip} /> : null}
                                        </View>
                                    </View>
                                    <Ring
                                        percent={s.usedPercent}
                                        color={ringColor}
                                        track={c.track}
                                        labelColor={s.level === "over" ? c.over : c.text}
                                        done={done}
                                    />
                                </PressableScale>
                            </Animated.View>
                        );
                    })}
                </View>

                {recent.length > 0 ? (
                    <View style={[styles.recent, { backgroundColor: c.card, borderColor: c.track }]}>
                        <Text style={[styles.recentTitle, { color: c.text }]}>{t("home.recent")}</Text>
                        {recent.map((e) => {
                            const envelopeName = envelopes.find((x) => x.id === e.envelopeId)?.name ?? "";
                            return (
                                <View key={e.id} style={styles.recentRow}>
                                    <View style={styles.cardText}>
                                        <Text style={[styles.recentNote, { color: c.text }]} numberOfLines={1}>
                                            {e.note ?? envelopeName}
                                        </Text>
                                        <Text style={[styles.recentMeta, { color: c.muted }]}>
                                            {e.note ? `${envelopeName} · ${expenseDateLabel(e.date, today, lang)}` : expenseDateLabel(e.date, today, lang)}
                                        </Text>
                                    </View>
                                    <Text style={[styles.recentAmount, { color: c.text }]}>{money.plain(e.amount)}</Text>
                                </View>
                            );
                        })}
                    </View>
                ) : null}

                {archived.length > 0 ? (
                    <View style={styles.account}>
                        <Link href="/archived" style={[styles.sectionLink, { color: c.muted }]} accessibilityRole="button">
                            {t("home.archivedLink", { count: archived.length })}
                        </Link>
                    </View>
                ) : null}

                {isConfigured && !session ? (
                    <View style={styles.account}>
                        <Link href="/login" style={[styles.sectionLink, { color: c.accent }]}>
                            {t("home.signInToSync")}
                        </Link>
                    </View>
                ) : null}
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
                    onPress={() => router.push("/add-expense")}
                    style={[styles.fab, { backgroundColor: c.accent, shadowColor: c.accent }]}
                    accessibilityRole="button"
                    accessibilityLabel={t("home.addExpense")}
                >
                    <Icon name="plus" color={c.onAccent} size={20} strokeWidth={2.4} />
                    <Text style={[styles.fabText, { color: c.onAccent }]}>{t("home.addExpense")}</Text>
                </PressableScale>
            </View>

            <Modal visible={infoOpen} transparent animationType="none" onRequestClose={() => setInfoOpen(false)}>
                <View style={styles.infoBackdrop}>
                    <BlurBackdrop onPress={() => setInfoOpen(false)} accessibilityLabel={t("common.close")} />
                    <View style={[styles.infoCard, { backgroundColor: c.card, borderColor: c.track }]}>
                        <CloseBadge onPress={() => setInfoOpen(false)} style={styles.infoClose} />
                        <View style={styles.infoHead}>
                            <Icon name="info" color={c.accent} size={18} strokeWidth={2.2} />
                            <Text style={[styles.infoTitle, { color: c.text }]}>
                                {free < 0 ? t("home.overAssigned") : t("home.unassigned")}
                            </Text>
                        </View>
                        <Text style={[styles.infoBody, { color: c.muted }]}>
                            {free < 0 ? t("home.overAssignedInfo") : t("home.unassignedInfo")}
                        </Text>
                    </View>
                </View>
            </Modal>

            <MonthPicker
                visible={pickingMonth}
                selected={month}
                onClose={() => setPickingMonth(false)}
                onPick={(m) => {
                    setPickingMonth(false);
                    void viewMonth(m);
                }}
            />
        </View>
    );
}

const WHITE_SOFT = "#D7EFE8";

const INFO_CARD_WIDTH = 300;

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { paddingHorizontal: 20 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
    monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 16 },
    monthButton: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1 },
    monthButtonText: { fontSize: 13, fontFamily: fonts.bold },
    nowPill: { height: 34, paddingHorizontal: 14, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    flip: { transform: [{ scaleX: -1 }] },
    headerText: { flex: 1, gap: 2, marginRight: 12 },
    date: { fontSize: 13, fontFamily: fonts.semibold },
    title: { fontSize: 28, lineHeight: 34, fontFamily: fonts.extrabold, letterSpacing: -0.6 },
    headerRight: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 },
    avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    avatarText: { fontSize: 16, fontFamily: fonts.extrabold },
    syncChip: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
    dot: { width: 7, height: 7, borderRadius: 4 },
    syncText: { fontSize: 12, fontFamily: fonts.bold },
    notice: { borderRadius: 16, padding: 14, gap: 6, marginBottom: 14 },
    noticeText: { fontSize: 13, lineHeight: 18, fontFamily: fonts.bold },
    hero: { borderRadius: 28, padding: 22, gap: 14, overflow: "hidden" },
    heroTop: { gap: 4 },
    heroLabel: { fontSize: 13, fontFamily: fonts.semibold, color: WHITE_SOFT },
    heroAmountRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
    heroAmount: { fontSize: 46, lineHeight: 54, fontFamily: fonts.extrabold, letterSpacing: -1.4, color: "#FFFFFF", fontVariant: ["tabular-nums"], flexShrink: 1 },
    heroUnit: { fontSize: 16, fontFamily: fonts.bold, color: WHITE_SOFT },
    heroBarBlock: { gap: 8 },
    heroBarLabels: { flexDirection: "row", justifyContent: "space-between" },
    heroSmall: { fontSize: 12, fontFamily: fonts.semibold, color: WHITE_SOFT, fontVariant: ["tabular-nums"] },
    tiles: { flexDirection: "row", gap: 10, paddingTop: 4 },
    tile: { flex: 1, minWidth: 0, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)", gap: 2 },
    tileLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    tileLabel: { fontSize: 11, fontFamily: fonts.semibold, color: WHITE_SOFT },
    tileValue: { fontSize: 15, fontFamily: fonts.extrabold, color: "#FFFFFF", fontVariant: ["tabular-nums"] },
    infoBackdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    infoCard: { width: "100%", maxWidth: INFO_CARD_WIDTH, borderRadius: 20, borderWidth: 1, padding: 18, gap: 10, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
    infoClose: { position: "absolute", top: -13, right: 18 },
    infoHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    infoTitle: { fontSize: 15, fontFamily: fonts.extrabold, flexShrink: 1 },
    infoBody: { fontSize: 13, lineHeight: 19, fontFamily: fonts.semibold },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 26, marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontFamily: fonts.extrabold, letterSpacing: -0.2 },
    sectionLink: { fontSize: 14, fontFamily: fonts.bold },
    hint: { fontSize: 13, fontFamily: fonts.semibold },
    list: { gap: 12 },
    card: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1 },
    iconTile: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
    cardText: { flex: 1, minWidth: 0, gap: 3 },
    cardName: { fontSize: 16, fontFamily: fonts.bold },
    cardSub: { flexDirection: "row", alignItems: "center", gap: 8 },
    cardLeft: { fontSize: 14, fontFamily: fonts.semibold, fontVariant: ["tabular-nums"] },
    empty: { alignItems: "center", gap: 12, paddingVertical: 26, paddingHorizontal: 12 },
    emptyIcon: { width: 84, height: 84, borderRadius: 28, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, lineHeight: 26, fontFamily: fonts.extrabold, textAlign: "center" },
    emptyText: { fontSize: 14, lineHeight: 21, fontFamily: fonts.semibold, textAlign: "center", maxWidth: 300 },
    emptyButton: { marginTop: 6, fontSize: 15, fontFamily: fonts.extrabold, paddingVertical: 15, paddingHorizontal: 28, borderRadius: 27, overflow: "hidden", textAlign: "center" },
    recent: { marginTop: 22, borderRadius: 22, borderWidth: 1, padding: 16, gap: 12 },
    recentTitle: { fontSize: 16, fontFamily: fonts.bold },
    recentRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    recentNote: { fontSize: 14, fontFamily: fonts.bold },
    recentMeta: { fontSize: 12, fontFamily: fonts.semibold },
    recentAmount: { fontSize: 14, fontFamily: fonts.bold, fontVariant: ["tabular-nums"] },
    account: { marginTop: 22, alignItems: "center", gap: 8 },
    fabZone: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingTop: 40 },
    fade: { position: "absolute", left: 0, right: 0, bottom: 0, top: 0 },
    fab: {
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
        width: 224, height: 58, borderRadius: 29,
        shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6,
    },
    fabText: { fontSize: 16, fontFamily: fonts.extrabold },
});
