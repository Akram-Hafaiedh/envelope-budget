import { Stack } from "expo-router";
import { ScrollView, StyleSheet, Text, View, useColorScheme } from "react-native";

import { EnvelopeStatus, monthStatuses, pace, paceAlert, totals, unassigned } from "../core/envelopes";
import { formatTND } from "../core/money";
import { SAMPLE_INCOME, SAMPLE_MONTH, SAMPLE_TODAY, sampleEnvelopes, sampleExpenses } from "../lib/sampleData";

const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

function monthLabel(month: string): string {
    const [year, m] = month.split("-");
    return `${MONTHS[Number(m) - 1]} ${year}`;
}

const palettes = {
    light: { bg: "#f4f6f4", card: "#ffffff", text: "#1b2420", muted: "#68736d", track: "#e1e6e2", ok: "#2f9e6f", warning: "#c9801a", over: "#d64545" },
    dark: { bg: "#111614", card: "#1a211e", text: "#e7ece8", muted: "#93a099", track: "#2a332f", ok: "#4ec79b", warning: "#f0a24a", over: "#ef6b6b" },
};

function statusLabel(s: EnvelopeStatus): string | null {
    if (s.level === "over") return "Over budget";
    if (s.remaining === 0 && s.budgeted > 0) return "Used up";
    if (s.level === "warning") return "Running low";
    return null;
}

export default function EnvelopesScreen() {
    const c = palettes[useColorScheme() === "dark" ? "dark" : "light"];
    const statuses = monthStatuses(sampleEnvelopes, sampleExpenses, SAMPLE_MONTH);
    const sum = totals(statuses);
    const free = unassigned(SAMPLE_INCOME, sampleEnvelopes);

    return (
        <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
            <Stack.Screen options={{ title: "Envelopes" }} />

            <View style={[styles.card, { backgroundColor: c.card }]}>
                <View style={styles.rowBetween}>
                    <Text style={[styles.month, { color: c.text }]}>{monthLabel(SAMPLE_MONTH)}</Text>
                    <Text style={[styles.tag, { color: c.muted, borderColor: c.track }]}>Sample data</Text>
                </View>
                <View style={styles.rowBetween}>
                    <Figure label="Budgeted" value={formatTND(sum.budgeted)} color={c.text} muted={c.muted} />
                    <Figure label="Spent" value={formatTND(sum.spent)} color={c.text} muted={c.muted} />
                    <Figure label="Left" value={formatTND(sum.remaining)} color={c.text} muted={c.muted} />
                </View>
                <Text style={[styles.small, { color: free < 0 ? c.over : c.muted }]}>
                    {free < 0
                        ? `Over-assigned by ${formatTND(-free)}`
                        : `${formatTND(free)} of income not assigned to an envelope`}
                </Text>
            </View>

            {statuses.map((s) => {
                const color = c[s.level];
                const label = statusLabel(s);
                const fast = paceAlert(s, SAMPLE_TODAY);
                return (
                    <View key={s.id} style={[styles.card, { backgroundColor: c.card }]}>
                        <View style={styles.rowBetween}>
                            <Text style={[styles.name, { color: c.text }]}>{s.name}</Text>
                            {label ? <Text style={[styles.pill, { color, borderColor: color }]}>{label}</Text> : null}
                        </View>
                        <View style={styles.rowBetween}>
                            <Text style={[styles.amount, { color: c.text }]}>
                                {formatTND(s.spent)} <Text style={{ color: c.muted }}>of {formatTND(s.budgeted)}</Text>
                            </Text>
                        </View>
                        <View
                            style={[styles.track, { backgroundColor: c.track }]}
                            accessibilityRole="progressbar"
                            accessibilityLabel={`${s.name} budget used`}
                            accessibilityValue={{ min: 0, max: 100, now: Math.min(100, s.usedPercent) }}
                        >
                            <View style={{ width: `${Math.min(100, s.usedPercent)}%`, height: "100%", backgroundColor: color }} />
                        </View>
                        <Text style={[styles.small, { color: s.remaining < 0 ? c.over : c.muted }]}>
                            {s.remaining < 0 ? `Over by ${formatTND(-s.remaining)}` : `${formatTND(s.remaining)} left`}
                        </Text>
                        {fast ? (
                            <Text style={[styles.small, { color: c.warning }]}>
                                Spending faster than the month: {s.usedPercent}% used, {pace(s, SAMPLE_TODAY).elapsedPercent}% of the month gone.
                            </Text>
                        ) : null}
                    </View>
                );
            })}
        </ScrollView>
    );
}

function Figure({ label, value, color, muted }: { label: string; value: string; color: string; muted: string }) {
    return (
        <View style={styles.figure}>
            <Text style={[styles.small, { color: muted }]}>{label}</Text>
            <Text style={[styles.figureValue, { color }]}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    content: { padding: 16, gap: 12 },
    card: { borderRadius: 12, padding: 16, gap: 8 },
    rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
    month: { fontSize: 20, fontWeight: "600" },
    tag: { fontSize: 11, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    figure: { gap: 2 },
    figureValue: { fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
    name: { fontSize: 16, fontWeight: "600" },
    pill: { fontSize: 11, fontWeight: "600", borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    amount: { fontSize: 15, fontVariant: ["tabular-nums"] },
    track: { height: 8, borderRadius: 4, overflow: "hidden" },
    small: { fontSize: 13, fontVariant: ["tabular-nums"] },
});
