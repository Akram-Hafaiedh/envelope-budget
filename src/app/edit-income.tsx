import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";

import { amountToText, validateIncome } from "../core/envelopeForm";
import { unassigned } from "../core/envelopes";
import { formatTND } from "../core/money";
import { useBudget } from "../hooks/useBudget";
import { useTheme } from "../hooks/useTheme";
import { setIncome } from "../lib/budgetStore";

const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

/** The income of the current month. */
export default function EditIncomeScreen() {
    const c = useTheme();
    const router = useRouter();
    const { envelopes, income, month } = useBudget();

    const [text, setText] = useState(income > 0 ? amountToText(income) : "");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const [year, m] = month.split("-");
    const entered = validateIncome(text);
    const free = entered.ok ? unassigned(entered.income, envelopes) : null;

    async function save() {
        if (busy) return;
        const result = validateIncome(text);
        if (!result.ok) {
            setError(result.error);
            return;
        }
        setBusy(true);
        setError(null);
        const saved = await setIncome(result.income);
        setBusy(false);
        if (!saved.ok) {
            setError(`Could not save: ${saved.error}`);
            return;
        }
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    return (
        <ScrollView
            style={{ backgroundColor: c.bg }}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
        >
            <Stack.Screen options={{ title: "Income", presentation: "modal" }} />

            <Text style={[styles.label, { color: c.muted }]}>
                Income for {MONTHS[Number(m) - 1]} {year} (TND)
            </Text>
            <TextInput
                style={[styles.input, { color: c.text, backgroundColor: c.card, borderColor: c.track }]}
                value={text}
                onChangeText={(t) => {
                    setText(t);
                    setError(null);
                }}
                placeholder="1800"
                placeholderTextColor={c.muted}
                keyboardType="decimal-pad"
                autoFocus
                accessibilityLabel="Income in TND"
            />
            {free !== null ? (
                <Text style={[styles.hint, { color: free < 0 ? c.over : c.muted }]}>
                    {free < 0
                        ? `Your envelopes add up to ${formatTND(-free)} more than this income`
                        : `${formatTND(free)} would be left to assign`}
                </Text>
            ) : null}
            {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}

            <Pressable
                style={[styles.save, { backgroundColor: c.accent, opacity: busy ? 0.6 : 1 }]}
                onPress={save}
                disabled={busy}
                accessibilityRole="button"
            >
                <Text style={[styles.saveText, { color: c.onAccent }]}>{busy ? "Saving..." : "Save income"}</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: { padding: 16, gap: 8 },
    label: { fontSize: 13, marginTop: 8 },
    input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
    hint: { fontSize: 13 },
    error: { fontSize: 13 },
    save: { marginTop: 16, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    saveText: { fontSize: 16, fontWeight: "600" },
});
