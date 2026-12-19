import * as Haptics from "expo-haptics";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";
import { envelopeLook } from "../core/envelopeLook";
import { addDays, Expense, monthStatuses } from "../core/envelopes";
import { ExpenseFormErrors, NewExpense, recentNotes, remainingAfter, validateExpenseForm } from "../core/expenseForm";
import { toMillimes } from "../core/money";
import { useBudget } from "../hooks/useBudget";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";
import { localizeError } from "../i18n";
import type { SaveResult } from "../lib/budgetStore";

/** Removes the browser's focus outline on web. Has no effect on the phone. */
const noOutline = Platform.select({ web: { outlineStyle: "none" } }) as object | undefined;

function amountOrNull(text: string): number | null {
    try {
        const value = toMillimes(text);
        return value > 0 ? value : null;
    } catch {
        return null;
    }
}

export type ExpenseFormValues = { amount: string; note: string; envelopeId: string | null; date: string };

type Props = {
    title: string;
    /** Starting values. Without it the form is empty and the date is today. */
    initial?: Partial<ExpenseFormValues>;
    /** The expense being edited, so "left after this" does not count it twice. */
    original?: Expense;
    submitLabel: string;
    /** Show the typed amount in the button ("Save 12.500 TND"). */
    showAmountInButton?: boolean;
    onSubmit: (expense: NewExpense) => Promise<SaveResult>;
    onDelete?: () => Promise<SaveResult>;
};

export function ExpenseForm({ title, initial, original, submitLabel, showAmountInButton, onSubmit, onDelete }: Props) {
    const c = useTheme();
    const money = useMoney();
    const { t } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { envelopes, expenses, today, month } = useBudget();

    const [amount, setAmount] = useState(initial?.amount ?? "");
    const [note, setNote] = useState(initial?.note ?? "");
    const [envelopeId, setEnvelopeId] = useState<string | null>(initial?.envelopeId ?? null);
    const [date, setDate] = useState(initial?.date ?? today);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [pickingDate, setPickingDate] = useState(false);
    const [errors, setErrors] = useState<ExpenseFormErrors>({});
    const [busy, setBusy] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const yesterday = addDays(today, -1);
    const customDate = pickingDate || (date !== today && date !== yesterday);
    const selected = monthStatuses(envelopes, expenses, month).find((s) => s.id === envelopeId);
    const typed = amountOrNull(amount);
    // When editing, the expense's own amount is already spent in its envelope: give it back before subtracting.
    const base = selected ? selected.remaining + (original && original.envelopeId === selected.id ? original.amount : 0) : 0;
    const after = selected ? remainingAfter(base, amount) : null;
    const movedFrom = original && envelopeId && envelopeId !== original.envelopeId ? envelopes.find((e) => e.id === original.envelopeId) : undefined;
    const suggestions = envelopeId ? recentNotes(expenses, envelopeId) : [];

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    async function save() {
        if (busy) return;
        const result = validateExpenseForm({ amount, envelopeId, date, note }, envelopes);
        if (!result.ok) {
            setErrors(result.errors);
            return;
        }
        setBusy(true);
        setSaveError(null);
        const saved = await onSubmit(result.expense);
        setBusy(false);
        if (!saved.ok) {
            setSaveError(saved.error);
            return;
        }
        if (Platform.OS !== "web") {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        }
        close();
    }

    async function remove() {
        if (!onDelete || busy) return;
        setBusy(true);
        setSaveError(null);
        const done = await onDelete();
        setBusy(false);
        if (!done.ok) {
            setSaveError(done.error);
            setConfirmingDelete(false);
            return;
        }
        if (Platform.OS !== "web") {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        }
        close();
    }

    const dateChip = (active: boolean) => [
        styles.dateChip,
        {
            borderColor: active ? c.accent : c.track,
            backgroundColor: active ? tint(c.accent, 0.14) : c.card,
        },
    ];
    const dateText = (active: boolean) => [
        styles.dateChipText,
        { color: active ? c.accent : c.text, fontFamily: active ? fonts.extrabold : fonts.bold },
    ];

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false, presentation: "modal" }} />
            <ScrollView
                contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 16) + 12, paddingBottom: insets.bottom + 24 }]}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
            >
                <View style={styles.top}>
                    <PressableScale
                        onPress={close}
                        style={[styles.closeButton, { backgroundColor: c.card, borderColor: c.track }]}
                        accessibilityRole="button"
                        accessibilityLabel={t("common.close")}
                    >
                        <Icon name="close" color={c.text} size={20} strokeWidth={2.2} />
                    </PressableScale>
                    <Text style={[styles.heading, { color: c.text }]}>{title}</Text>
                    <View style={styles.closeSpacer} />
                </View>

                <View style={styles.amountBlock}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("exp.amount")}</Text>
                    <View style={styles.amountRow}>
                        <TextInput
                            style={[styles.amountInput, { color: c.text }, noOutline]}
                            value={amount}
                            onChangeText={(text) => {
                                setAmount(text);
                                setErrors((e) => ({ ...e, amount: undefined }));
                            }}
                            placeholder={money.plain(0)}
                            placeholderTextColor={c.track}
                            keyboardType="decimal-pad"
                            selectionColor={c.accent}
                            autoFocus={!original}
                            accessibilityLabel={t("exp.amountA11y", { code: money.code })}
                        />
                        <Text style={[styles.unit, { color: c.muted }]}>{money.code}</Text>
                    </View>
                    {errors.amount ? <Text style={[styles.error, { color: c.over }]}>{errors.amount}</Text> : null}
                    {selected ? (
                        <View
                            style={[
                                styles.afterChip,
                                { backgroundColor: tint(after !== null && after < 0 ? c.over : c.accent, 0.12) },
                            ]}
                        >
                            <View style={[styles.afterDot, { backgroundColor: after !== null && after < 0 ? c.over : c.accent }]} />
                            <Text style={[styles.afterText, { color: after !== null && after < 0 ? c.over : c.accent }]}>
                                {after === null
                                    ? selected.remaining < 0
                                        ? t("exp.alreadyOver", { name: selected.name, amount: money.plain(-selected.remaining) })
                                        : t("exp.leftIn", { amount: money.plain(selected.remaining), name: selected.name })
                                    : after < 0
                                      ? t("exp.willBeOver", { name: selected.name, amount: money.plain(-after) })
                                      : t("exp.leftAfter", { amount: money.plain(after), name: selected.name })}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("exp.envelope")}</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles} keyboardShouldPersistTaps="handled">
                        {envelopes.map((e) => {
                            const look = envelopeLook(e.name);
                            const hue = c.hues[look.hue];
                            const active = e.id === envelopeId;
                            return (
                                <PressableScale
                                    key={e.id}
                                    haptic
                                    onPress={() => {
                                        setEnvelopeId(e.id);
                                        setErrors((x) => ({ ...x, envelope: undefined }));
                                    }}
                                    style={[
                                        styles.tile,
                                        {
                                            backgroundColor: active ? tint(hue, 0.14) : c.card,
                                            borderColor: active ? c.accent : c.track,
                                        },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    accessibilityLabel={e.name}
                                >
                                    <Icon name={look.icon} color={hue} size={22} strokeWidth={1.9} />
                                    <Text style={[styles.tileName, { color: c.text }]} numberOfLines={1}>
                                        {e.name}
                                    </Text>
                                </PressableScale>
                            );
                        })}
                    </ScrollView>
                    {movedFrom ? (
                        <Text style={[styles.moveHint, { color: c.muted }]}>{t("exp.movesFrom", { name: movedFrom.name })}</Text>
                    ) : null}
                    {errors.envelope ? <Text style={[styles.error, { color: c.over }]}>{errors.envelope}</Text> : null}
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("exp.note")}</Text>
                    <View style={[styles.noteField, { backgroundColor: c.card, borderColor: c.track }]}>
                        <Icon name="pencil" color={c.muted} size={18} strokeWidth={2} />
                        <TextInput
                            style={[styles.noteInput, { color: c.text }, noOutline]}
                            value={note}
                            onChangeText={setNote}
                            placeholder={t("exp.notePlaceholder")}
                            placeholderTextColor={c.muted}
                            accessibilityLabel={t("exp.note")}
                        />
                    </View>
                    {suggestions.length > 0 ? (
                        <View style={styles.wrap}>
                            {suggestions.map((s) => (
                                <PressableScale
                                    key={s}
                                    onPress={() => setNote(s)}
                                    style={[styles.suggestion, { backgroundColor: c.card, borderColor: c.track }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("exp.useNote", { note: s })}
                                >
                                    <Text style={[styles.suggestionText, { color: c.muted }]}>{s}</Text>
                                </PressableScale>
                            ))}
                        </View>
                    ) : null}
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("exp.date")}</Text>
                    <View style={styles.wrap}>
                        <PressableScale
                            onPress={() => {
                                setDate(today);
                                setPickingDate(false);
                                setErrors((e) => ({ ...e, date: undefined }));
                            }}
                            style={dateChip(!customDate && date === today)}
                            accessibilityRole="button"
                        >
                            <Text style={dateText(!customDate && date === today)}>{t("exp.today")}</Text>
                        </PressableScale>
                        <PressableScale
                            onPress={() => {
                                setDate(yesterday);
                                setPickingDate(false);
                                setErrors((e) => ({ ...e, date: undefined }));
                            }}
                            style={dateChip(!customDate && date === yesterday)}
                            accessibilityRole="button"
                        >
                            <Text style={dateText(!customDate && date === yesterday)}>{t("exp.yesterday")}</Text>
                        </PressableScale>
                        <PressableScale onPress={() => setPickingDate(true)} style={[...dateChip(customDate), styles.pickChip]} accessibilityRole="button">
                            <Icon name="calendar" color={customDate ? c.accent : c.text} size={16} strokeWidth={2} />
                            <Text style={dateText(customDate)}>{t("exp.pickDate")}</Text>
                        </PressableScale>
                    </View>
                    {customDate ? (
                        <TextInput
                            style={[styles.dateInput, { color: c.text, backgroundColor: c.card, borderColor: c.track }, noOutline]}
                            value={date}
                            onChangeText={(text) => {
                                setDate(text);
                                setErrors((e) => ({ ...e, date: undefined }));
                            }}
                            placeholder={t("exp.datePlaceholder")}
                            placeholderTextColor={c.muted}
                            autoCapitalize="none"
                            autoCorrect={false}
                            accessibilityLabel={t("exp.date")}
                        />
                    ) : null}
                    {errors.date ? <Text style={[styles.error, { color: c.over }]}>{errors.date}</Text> : null}
                </View>

                <View style={styles.footer}>
                    {saveError ? <Text style={[styles.error, { color: c.over, textAlign: "center" }]}>{t("common.couldNotSave", { error: localizeError(saveError) })}</Text> : null}
                    <PressableScale
                        haptic
                        onPress={save}
                        disabled={busy}
                        style={[styles.save, { backgroundColor: c.accent, shadowColor: c.accent, opacity: busy ? 0.6 : 1 }]}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.saveText, { color: c.onAccent }]}>
                            {busy ? t("exp.saving") : showAmountInButton && typed ? t("exp.saveAmount", { amount: money.plain(typed), code: money.code }) : submitLabel}
                        </Text>
                    </PressableScale>
                    {onDelete ? (
                        <PressableScale
                            onPress={() => setConfirmingDelete(true)}
                            disabled={busy}
                            style={[styles.deleteButton, { borderColor: c.track }]}
                            accessibilityRole="button"
                            accessibilityLabel={t("exp.delete")}
                        >
                            <Icon name="trash" color={c.over} size={18} strokeWidth={2} />
                            <Text style={[styles.deleteText, { color: c.over }]}>{t("exp.delete")}</Text>
                        </PressableScale>
                    ) : null}
                </View>
            </ScrollView>

            <ConfirmDialog
                visible={confirmingDelete}
                title={t("exp.delete")}
                message={t("exp.deleteInfo")}
                confirmLabel={t("common.delete")}
                busy={busy}
                onConfirm={remove}
                onCancel={() => setConfirmingDelete(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
    top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 44 },
    closeButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1 },
    closeSpacer: { width: 44, height: 44 },
    heading: { fontSize: 17, fontFamily: fonts.extrabold },
    amountBlock: { alignItems: "center", gap: 8, paddingTop: 6 },
    label: { fontSize: 13, fontFamily: fonts.bold },
    amountRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    amountInput: { fontSize: 56, lineHeight: 66, fontFamily: fonts.extrabold, letterSpacing: -1.6, width: 180, textAlign: "center", paddingVertical: 0, fontVariant: ["tabular-nums"] },
    unit: { fontSize: 18, fontFamily: fonts.bold },
    afterChip: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 },
    afterDot: { width: 7, height: 7, borderRadius: 4 },
    afterText: { fontSize: 13, fontFamily: fonts.bold },
    group: { gap: 10 },
    tiles: { gap: 10, paddingRight: 20 },
    tile: { width: 84, height: 78, borderRadius: 20, padding: 10, justifyContent: "space-between", borderWidth: 2 },
    tileName: { fontSize: 12, fontFamily: fonts.extrabold },
    noteField: { flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
    noteInput: { flex: 1, fontSize: 15, fontFamily: fonts.semibold, paddingVertical: 0 },
    wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    suggestion: { height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1.5, justifyContent: "center" },
    suggestionText: { fontSize: 13, fontFamily: fonts.bold },
    dateChip: { height: 38, paddingHorizontal: 16, borderRadius: 19, borderWidth: 1.5, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
    pickChip: { paddingHorizontal: 14 },
    dateChipText: { fontSize: 14 },
    dateInput: { height: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 15, fontFamily: fonts.semibold },
    error: { fontSize: 13, fontFamily: fonts.semibold },
    moveHint: { fontSize: 13, fontFamily: fonts.semibold },
    deleteButton: { height: 52, borderRadius: 26, borderWidth: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    deleteText: { fontSize: 15, fontFamily: fonts.bold },
    footer: { marginTop: "auto", gap: 10, paddingTop: 8 },
    save: {
        height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center",
        shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6,
    },
    saveText: { fontSize: 16, fontFamily: fonts.extrabold },
});
