import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { addDays, monthStatuses } from "../core/envelopes";
import { ExpenseFormErrors, validateExpenseForm } from "../core/expenseForm";
import { formatTND } from "../core/money";
import { useBudget } from "../hooks/useBudget";
import { useTheme } from "../hooks/useTheme";
import { addExpense } from "../lib/budgetStore";

export default function AddExpenseScreen() {
    const c = useTheme();
    const router = useRouter();
    const { envelopes, expenses, today, month } = useBudget();

    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const [envelopeId, setEnvelopeId] = useState<string | null>(null);
    const [date, setDate] = useState(today);
    const [errors, setErrors] = useState<ExpenseFormErrors>({});
    const [busy, setBusy] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const selected = monthStatuses(envelopes, expenses, month).find((s) => s.id === envelopeId);

    async function save() {
        if (busy) return;
        const result = validateExpenseForm({ amount, envelopeId, date, note }, envelopes);
        if (!result.ok) {
            setErrors(result.errors);
            return;
        }
        setBusy(true);
        setSaveError(null);
        const saved = await addExpense(result.expense);
        setBusy(false);
        if (!saved.ok) {
            setSaveError(saved.error);
            return;
        }
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    const input = [styles.input, { color: c.text, backgroundColor: c.card, borderColor: c.track }];
    const chip = (active: boolean) => [
        styles.chip,
        { borderColor: active ? c.accent : c.track, backgroundColor: active ? c.accent : c.card },
    ];
    const chipText = (active: boolean) => ({ color: active ? c.onAccent : c.text, fontSize: 14 });

    return (
        <ScrollView
            style={{ backgroundColor: c.bg }}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
        >
            <Stack.Screen options={{ title: "Add expense", presentation: "modal" }} />

            <Text style={[styles.label, { color: c.muted }]}>Amount (TND)</Text>
            <TextInput
                style={input}
                value={amount}
                onChangeText={(t) => {
                    setAmount(t);
                    setErrors((e) => ({ ...e, amount: undefined }));
                }}
                placeholder="12.500"
                placeholderTextColor={c.muted}
                keyboardType="decimal-pad"
                autoFocus
                accessibilityLabel="Amount in TND"
            />
            {errors.amount ? <Text style={[styles.error, { color: c.over }]}>{errors.amount}</Text> : null}

            <Text style={[styles.label, { color: c.muted }]}>What was it? (optional)</Text>
            <TextInput
                style={input}
                value={note}
                onChangeText={setNote}
                placeholder="taxi to work"
                placeholderTextColor={c.muted}
                accessibilityLabel="Note"
            />

            <Text style={[styles.label, { color: c.muted }]}>Envelope</Text>
            <View style={styles.chips}>
                {envelopes.map((e) => (
                    <Pressable
                        key={e.id}
                        style={chip(e.id === envelopeId)}
                        onPress={() => {
                            setEnvelopeId(e.id);
                            setErrors((x) => ({ ...x, envelope: undefined }));
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: e.id === envelopeId }}
                    >
                        <Text style={chipText(e.id === envelopeId)}>{e.name}</Text>
                    </Pressable>
                ))}
            </View>
            {selected ? (
                <Text style={[styles.hint, { color: selected.remaining < 0 ? c.over : c.muted }]}>
                    {selected.remaining < 0
                        ? `${selected.name} is already over by ${formatTND(-selected.remaining)}`
                        : `${formatTND(selected.remaining)} left in ${selected.name}`}
                </Text>
            ) : null}
            {errors.envelope ? <Text style={[styles.error, { color: c.over }]}>{errors.envelope}</Text> : null}

            <Text style={[styles.label, { color: c.muted }]}>Date</Text>
            <View style={styles.chips}>
                <Pressable style={chip(date === today)} onPress={() => setDate(today)} accessibilityRole="button">
                    <Text style={chipText(date === today)}>Today</Text>
                </Pressable>
                <Pressable
                    style={chip(date === addDays(today, -1))}
                    onPress={() => setDate(addDays(today, -1))}
                    accessibilityRole="button"
                >
                    <Text style={chipText(date === addDays(today, -1))}>Yesterday</Text>
                </Pressable>
            </View>
            <TextInput
                style={input}
                value={date}
                onChangeText={(t) => {
                    setDate(t);
                    setErrors((e) => ({ ...e, date: undefined }));
                }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={c.muted}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Date"
            />
            {errors.date ? <Text style={[styles.error, { color: c.over }]}>{errors.date}</Text> : null}

            {saveError ? <Text style={[styles.error, { color: c.over }]}>Could not save: {saveError}</Text> : null}

            <Pressable
                style={[styles.save, { backgroundColor: c.accent, opacity: busy ? 0.6 : 1 }]}
                onPress={save}
                disabled={busy}
                accessibilityRole="button"
            >
                <Text style={[styles.saveText, { color: c.onAccent }]}>{busy ? "Saving..." : "Save expense"}</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: { padding: 16, gap: 8 },
    label: { fontSize: 13, marginTop: 8 },
    input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
    hint: { fontSize: 13 },
    error: { fontSize: 13 },
    save: { marginTop: 16, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    saveText: { fontSize: 16, fontWeight: "600" },
});
