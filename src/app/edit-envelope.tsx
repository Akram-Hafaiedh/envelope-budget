import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { Icon } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { PrimaryButton } from "../components/PrimaryButton";
import { TopBar } from "../components/TopBar";
import {
    amountToText,
    assignmentNote,
    EnvelopeFormErrors,
    MAX_NAME_LENGTH,
    validateEnvelopeForm,
} from "../core/envelopeForm";
import { envelopeLook } from "../core/envelopeLook";
import { monthTitle } from "../core/dates";
import { toMillimes } from "../core/money";
import { useBudget } from "../hooks/useBudget";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useMoney } from "../hooks/useMoney";
import { useT } from "../hooks/useT";
import { localizeError } from "../i18n";
import { addEnvelope, archiveEnvelope, removeEnvelope, updateEnvelope } from "../lib/budgetStore";

/** Removes the browser's focus outline on web. Has no effect on the phone. */
const noOutline = Platform.select({ web: { outlineStyle: "none" } }) as object | undefined;

/** Add an envelope, or edit one when opened with ?id=... */
export default function EditEnvelopeScreen() {
    const c = useTheme();
    const money = useMoney();
    const { t, lang } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const { envelopes, income, month, source } = useBudget();
    const editing = id ? envelopes.find((e) => e.id === id) : undefined;

    const [name, setName] = useState(editing?.name ?? "");
    const [budget, setBudget] = useState(editing ? amountToText(editing.budgeted) : "");
    const [carryOver, setCarryOver] = useState(editing?.carryOver ?? false);
    const [budgetThisMonthOnly, setBudgetThisMonthOnly] = useState(false);
    const [focus, setFocus] = useState<"name" | "budget" | null>(null);
    const [errors, setErrors] = useState<EnvelopeFormErrors>({});
    const [busy, setBusy] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    async function save() {
        if (busy) return;
        const result = validateEnvelopeForm({ name, budget, carryOver }, envelopes, editing?.id ?? null);
        if (!result.ok) {
            setErrors(result.errors);
            return;
        }
        setBusy(true);
        setSaveError(null);
        const saved = editing
            ? await updateEnvelope(editing.id, result.values, { budgetThisMonthOnly })
            : await addEnvelope(result.values);
        setBusy(false);
        if (!saved.ok) {
            setSaveError(localizeError(saved.error));
            return;
        }
        close();
    }

    // Back to the list: going "back" would land on the detail screen of an envelope that is no longer shown.
    function leaveToList() {
        router.dismissTo("/envelopes");
    }

    async function archive() {
        if (!editing || busy) return;
        setBusy(true);
        setSaveError(null);
        const done = await archiveEnvelope(editing.id);
        setBusy(false);
        if (!done.ok) {
            setSaveError(localizeError(done.error));
            return;
        }
        leaveToList();
    }

    async function remove() {
        if (!editing || busy) return;
        setBusy(true);
        setSaveError(null);
        const removed = await removeEnvelope(editing.id);
        setBusy(false);
        setConfirmDelete(false);
        if (!removed.ok) {
            setSaveError(localizeError(removed.error));
            return;
        }
        leaveToList();
    }

    // Opened for an envelope that is not there (deleted on another device, or the budget is still loading).
    if (id && !editing) {
        return (
            <View style={[styles.screen, { backgroundColor: c.bg, paddingTop: insets.top + 14, paddingHorizontal: 20, gap: 18 }]}>
                <Stack.Screen options={{ headerShown: false, presentation: "modal" }} />
                <TopBar icon="close" onPress={close} title={t("env.edit")} />
                <Text style={[styles.hint, { color: c.muted }]}>{t("detail.notAvailable")}</Text>
            </View>
        );
    }

    const previewName = name.trim() || t("env.new");
    const look = envelopeLook(name.trim() || "envelope");
    const hue = name.trim() ? c.hues[look.hue] : c.muted;
    let previewBudget = money.plain(0);
    try {
        previewBudget = money.plain(Math.max(0, toMillimes(budget)));
    } catch {
        // keep the placeholder while the field is empty or half typed
    }
    const note = assignmentNote(income, envelopes, editing?.id ?? null, budget, lang, money.code);

    const box = (field: "name" | "budget", bad: boolean) => [
        styles.box,
        { backgroundColor: c.card, borderColor: bad ? c.over : focus === field ? c.accent : c.track },
        bad
            ? { shadowColor: c.over }
            : focus === field
              ? { shadowColor: c.accent }
              : null,
        (bad || focus === field) && styles.glow,
    ];

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false, presentation: "modal" }} />
            <ScrollView
                contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 16) + 12, paddingBottom: insets.bottom + 24 }]}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
            >
                <TopBar icon="close" onPress={close} title={editing ? t("env.edit") : t("env.new")} />

                <View style={[styles.preview, { backgroundColor: c.card, borderColor: c.track }]}>
                    <View style={[styles.previewIcon, { backgroundColor: tint(hue, 0.18) }]}>
                        <Icon name={name.trim() ? look.icon : "envelope"} color={hue} size={26} />
                    </View>
                    <View style={styles.previewText}>
                        <Text style={[styles.previewName, { color: c.text }]} numberOfLines={1}>
                            {previewName}
                        </Text>
                        <Text style={[styles.previewBudget, { color: c.muted }]}>{t("archived.eachMonth", { amount: previewBudget, code: money.code })}</Text>
                    </View>
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("env.name")}</Text>
                    <View style={box("name", !!errors.name)}>
                        <TextInput
                            style={[styles.input, { color: c.text }, noOutline]}
                            value={name}
                            onChangeText={(text) => {
                                setName(text);
                                setErrors((e) => ({ ...e, name: undefined }));
                            }}
                            onFocus={() => setFocus("name")}
                            onBlur={() => setFocus(null)}
                            placeholder={t("env.namePlaceholder")}
                            placeholderTextColor={c.muted}
                            maxLength={MAX_NAME_LENGTH + 10}
                            autoFocus={!editing}
                            selectionColor={c.accent}
                            accessibilityLabel={t("env.nameA11y")}
                        />
                    </View>
                    {errors.name ? (
                        <View style={styles.errorRow}>
                            <Icon name="close" color={c.over} size={14} strokeWidth={2.4} />
                            <Text style={[styles.error, { color: c.over }]}>{errors.name}</Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>
                        {editing ? t("env.budgetFor", { month: monthTitle(month, lang) }) : t("env.budget")}
                    </Text>
                    <View style={box("budget", !!errors.budget)}>
                        <TextInput
                            style={[styles.input, { color: c.text }, noOutline]}
                            value={budget}
                            onChangeText={(text) => {
                                setBudget(text);
                                setErrors((e) => ({ ...e, budget: undefined }));
                            }}
                            onFocus={() => setFocus("budget")}
                            onBlur={() => setFocus(null)}
                            placeholder="300"
                            placeholderTextColor={c.muted}
                            keyboardType="decimal-pad"
                            selectionColor={c.accent}
                            accessibilityLabel={t("env.budgetA11y", { code: money.code })}
                        />
                        <Text style={[styles.unit, { color: c.muted }]}>{money.code}</Text>
                    </View>
                    {errors.budget ? (
                        <View style={styles.errorRow}>
                            <Icon name="close" color={c.over} size={14} strokeWidth={2.4} />
                            <Text style={[styles.error, { color: c.over }]}>{errors.budget}</Text>
                        </View>
                    ) : (
                        <View style={styles.errorRow}>
                            <View style={[styles.dot, { backgroundColor: note.over ? c.over : c.accent }]} />
                            <Text style={[styles.helper, { color: note.over ? c.over : c.muted }]}>{note.text}</Text>
                        </View>
                    )}
                </View>

                {editing && source === "synced" ? (
                    <View style={styles.group}>
                        <Text style={[styles.label, { color: c.muted }]}>{t("env.budgetScope")}</Text>
                        <View style={styles.scopeRow}>
                            {(
                                [
                                    [false, t("env.budgetFromNow")],
                                    [true, t("env.budgetThisMonth")],
                                ] as const
                            ).map(([only, label]) => {
                                const active = budgetThisMonthOnly === only;
                                return (
                                    <PressableScale
                                        key={label}
                                        onPress={() => setBudgetThisMonthOnly(only)}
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

                <View style={[styles.carryCard, { backgroundColor: c.card, borderColor: c.track }]}>
                    <View style={styles.carryText}>
                        <Text style={[styles.archiveTitle, { color: c.text }]}>{t("env.carry")}</Text>
                        <Text style={[styles.helper, { color: c.muted }]}>{t("env.carryBody")}</Text>
                        {editing?.carriedIn ? (
                            <Text style={[styles.helper, { color: c.accent }]}>
                                {t("env.carriedNow", { amount: money.plain(editing.carriedIn), code: money.code })}
                            </Text>
                        ) : null}
                    </View>
                    <Switch
                        value={carryOver}
                        onValueChange={setCarryOver}
                        trackColor={{ true: c.accent, false: c.track }}
                        accessibilityLabel={t("env.carry")}
                    />
                </View>

                {editing ? (
                    <View style={styles.group}>
                        <Pressable
                            onPress={archive}
                            disabled={busy}
                            accessibilityRole="button"
                            accessibilityLabel={t("env.archive")}
                            style={[styles.archiveCard, { backgroundColor: c.card, borderColor: c.track }]}
                        >
                            <View style={[styles.archiveIcon, { backgroundColor: tint(c.accent, 0.12) }]}>
                                <Icon name="archive" color={c.accent} size={20} strokeWidth={2} />
                            </View>
                            <View style={styles.previewText}>
                                <Text style={[styles.archiveTitle, { color: c.text }]}>{t("env.archive")}</Text>
                                <Text style={[styles.hint, { color: c.muted }]}>
                                    {t("env.archiveBody")}
                                </Text>
                            </View>
                        </Pressable>
                        <Pressable onPress={() => setConfirmDelete(true)} disabled={busy} accessibilityRole="button" style={styles.deleteLink}>
                            <Text style={[styles.deleteTitle, { color: c.over }]}>{t("env.delete")}</Text>
                        </Pressable>
                        <Text style={[styles.hint, { color: c.muted, textAlign: "center" }]}>
                            {t("env.deleteHint")}
                        </Text>
                    </View>
                ) : null}

                <View style={styles.footer}>
                    {saveError ? <Text style={[styles.error, { color: c.over, textAlign: "center" }]}>{t("common.couldNotSave", { error: localizeError(saveError) })}</Text> : null}
                    <PrimaryButton label={editing ? t("env.save") : t("home.addEnvelope")} onPress={save} busy={busy} />
                </View>
            </ScrollView>

            <ConfirmDialog
                visible={confirmDelete}
                title={t("env.delete")}
                message={t("env.deleteInfo")}
                confirmLabel={t("common.delete")}
                busy={busy}
                onConfirm={remove}
                onCancel={() => setConfirmDelete(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
    preview: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 24, borderWidth: 1 },
    previewIcon: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    previewText: { flex: 1, minWidth: 0, gap: 3 },
    previewName: { fontSize: 17, fontFamily: fonts.extrabold },
    previewBudget: { fontSize: 14, fontFamily: fonts.semibold, fontVariant: ["tabular-nums"] },
    group: { gap: 8 },
    label: { fontSize: 13, fontFamily: fonts.bold },
    box: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, borderRadius: 16, borderWidth: 1.5 },
    glow: { shadowOpacity: 0.22, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
    input: { flex: 1, fontSize: 17, fontFamily: fonts.bold, paddingVertical: 0 },
    unit: { fontSize: 14, fontFamily: fonts.bold },
    errorRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    error: { fontSize: 13, fontFamily: fonts.bold },
    helper: { fontSize: 13, fontFamily: fonts.semibold, flex: 1 },
    dot: { width: 7, height: 7, borderRadius: 4 },
    hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
    scopeRow: { flexDirection: "row", gap: 8 },
    scopeChip: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    scopeChipText: { fontSize: 13, fontFamily: fonts.bold },
    carryCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, borderWidth: 1 },
    carryText: { flex: 1, minWidth: 0, gap: 4 },
    archiveCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, borderWidth: 1 },
    archiveIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    archiveTitle: { fontSize: 15, fontFamily: fonts.extrabold },
    deleteLink: { alignItems: "center", paddingVertical: 12 },
    deleteTitle: { fontSize: 15, fontFamily: fonts.extrabold },
    footer: { marginTop: "auto", gap: 10, paddingTop: 8 },
});
