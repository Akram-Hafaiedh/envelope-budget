import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";

import { amountToText, EnvelopeFormErrors, MAX_NAME_LENGTH, validateEnvelopeForm } from "../core/envelopeForm";
import { useBudget } from "../hooks/useBudget";
import { useTheme } from "../hooks/useTheme";
import { addEnvelope, removeEnvelope, updateEnvelope } from "../lib/budgetStore";

/** Add an envelope, or edit one when opened with ?id=... */
export default function EditEnvelopeScreen() {
    const c = useTheme();
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const { envelopes } = useBudget();
    const editing = id ? envelopes.find((e) => e.id === id) : undefined;

    const [name, setName] = useState(editing?.name ?? "");
    const [budget, setBudget] = useState(editing ? amountToText(editing.budgeted) : "");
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
        const result = validateEnvelopeForm({ name, budget }, envelopes, editing?.id ?? null);
        if (!result.ok) {
            setErrors(result.errors);
            return;
        }
        setBusy(true);
        setSaveError(null);
        const saved = editing ? await updateEnvelope(editing.id, result.values) : await addEnvelope(result.values);
        setBusy(false);
        if (!saved.ok) {
            setSaveError(saved.error);
            return;
        }
        close();
    }

    async function remove() {
        if (!editing || busy) return;
        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }
        setBusy(true);
        setSaveError(null);
        const removed = await removeEnvelope(editing.id);
        setBusy(false);
        setConfirmDelete(false);
        if (!removed.ok) {
            setSaveError(removed.error);
            return;
        }
        close();
    }

    const input = [styles.input, { color: c.text, backgroundColor: c.card, borderColor: c.track }];

    // Opened for an envelope that is not there (deleted on another device, or the budget is still loading).
    if (id && !editing) {
        return (
            <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
                <Stack.Screen options={{ title: "Edit envelope", presentation: "modal" }} />
                <Text style={[styles.hint, { color: c.muted }]}>This envelope is not available.</Text>
                <Pressable onPress={close} accessibilityRole="button">
                    <Text style={[styles.hint, { color: c.accent, fontWeight: "600" }]}>Go back</Text>
                </Pressable>
            </ScrollView>
        );
    }

    return (
        <ScrollView
            style={{ backgroundColor: c.bg }}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
        >
            <Stack.Screen options={{ title: editing ? "Edit envelope" : "New envelope", presentation: "modal" }} />

            <Text style={[styles.label, { color: c.muted }]}>Name</Text>
            <TextInput
                style={input}
                value={name}
                onChangeText={(t) => {
                    setName(t);
                    setErrors((e) => ({ ...e, name: undefined }));
                }}
                placeholder="Groceries"
                placeholderTextColor={c.muted}
                maxLength={MAX_NAME_LENGTH + 10}
                autoFocus={!editing}
                accessibilityLabel="Envelope name"
            />
            {errors.name ? <Text style={[styles.error, { color: c.over }]}>{errors.name}</Text> : null}

            <Text style={[styles.label, { color: c.muted }]}>Budget for the month (TND)</Text>
            <TextInput
                style={input}
                value={budget}
                onChangeText={(t) => {
                    setBudget(t);
                    setErrors((e) => ({ ...e, budget: undefined }));
                }}
                placeholder="300"
                placeholderTextColor={c.muted}
                keyboardType="decimal-pad"
                accessibilityLabel="Budget in TND"
            />
            {errors.budget ? <Text style={[styles.error, { color: c.over }]}>{errors.budget}</Text> : null}

            {saveError ? <Text style={[styles.error, { color: c.over }]}>Could not save: {saveError}</Text> : null}

            <Pressable
                style={[styles.save, { backgroundColor: c.accent, opacity: busy ? 0.6 : 1 }]}
                onPress={save}
                disabled={busy}
                accessibilityRole="button"
            >
                <Text style={[styles.saveText, { color: c.onAccent }]}>
                    {busy ? "Saving..." : editing ? "Save changes" : "Add envelope"}
                </Text>
            </Pressable>

            {editing ? (
                <Pressable onPress={remove} disabled={busy} accessibilityRole="button" style={styles.delete}>
                    <Text style={[styles.hint, { color: c.over, fontWeight: "600" }]}>
                        {confirmDelete ? "Tap again to delete this envelope" : "Delete envelope"}
                    </Text>
                </Pressable>
            ) : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: { padding: 16, gap: 8 },
    label: { fontSize: 13, marginTop: 8 },
    input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
    hint: { fontSize: 14 },
    error: { fontSize: 13 },
    save: { marginTop: 16, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    saveText: { fontSize: 16, fontWeight: "600" },
    delete: { marginTop: 16, alignItems: "center", paddingVertical: 8 },
});
