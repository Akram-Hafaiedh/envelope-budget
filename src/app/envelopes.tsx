import { Link, Stack } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  EnvelopeStatus,
  expensesInMonth,
  monthStatuses,
  pace,
  paceAlert,
  totals,
  unassigned,
} from "../core/envelopes";
import { formatTND } from "../core/money";
import { signOut, useAuth } from "../hooks/useAuth";
import { useBudget } from "../hooks/useBudget";
import { useTheme } from "../hooks/useTheme";
import { refresh } from "../lib/budgetStore";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function monthLabel(month: string): string {
  const [year, m] = month.split("-");
  return `${MONTHS[Number(m) - 1]} ${year}`;
}

function statusLabel(s: EnvelopeStatus): string | null {
  if (s.level === "over") return "Over budget";
  if (s.remaining === 0 && s.budgeted > 0) return "Used up";
  if (s.level === "warning") return "Running low";
  return null;
}

export default function EnvelopesScreen() {
  const c = useTheme();
  const { envelopes, expenses, income, today, month, source, loading, error } = useBudget();
  const { session, isConfigured } = useAuth();
  const statuses = monthStatuses(envelopes, expenses, month);
  const sum = totals(statuses);
  const free = unassigned(income, envelopes);
  const recent = expensesInMonth(expenses, month)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.content}
      refreshControl={
        source === "synced" ? <RefreshControl refreshing={loading} onRefresh={() => refresh()} /> : undefined
      }
    >
      <Stack.Screen
        options={{
          title: "Envelopes",
          headerRight: () => (
            <Link href="/add-expense" style={{ color: c.accent, fontSize: 16, fontWeight: "600" }}>
              Add expense
            </Link>
          ),
        }}
      />

      {error ? (
        <View style={[styles.card, { backgroundColor: c.card }]}>
          <Text style={[styles.small, { color: c.over }]}>Could not reach your budget: {error}</Text>
          <Pressable onPress={() => refresh()} accessibilityRole="button">
            <Text style={[styles.small, { color: c.accent, fontWeight: "600" }]}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {source === "synced" && loading && envelopes.length === 0 ? (
        <Text style={[styles.small, { color: c.muted }]}>Loading your budget...</Text>
      ) : null}

      <View style={[styles.card, { backgroundColor: c.card }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.month, { color: c.text }]}>{monthLabel(month)}</Text>
          <Text style={[styles.tag, { color: c.muted, borderColor: c.track }]}>
            {source === "synced" ? "Synced" : "Sample data"}
          </Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={[styles.small, { color: c.muted }]}>Income {formatTND(income)}</Text>
          <Link href="/edit-income" style={[styles.small, { color: c.accent, fontWeight: "600" }]}>
            Edit income
          </Link>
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
        const fast = paceAlert(s, today);
        return (
          <View key={s.id} style={[styles.card, { backgroundColor: c.card }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.name, { color: c.text }]}>{s.name}</Text>
              <View style={styles.row}>
                {label ? <Text style={[styles.pill, { color, borderColor: color }]}>{label}</Text> : null}
                <Link
                  href={{ pathname: "/edit-envelope", params: { id: s.id } }}
                  style={[styles.small, { color: c.accent, fontWeight: "600" }]}
                >
                  Edit
                </Link>
              </View>
            </View>
            <Text style={[styles.amount, { color: c.text }]}>
              {formatTND(s.spent)} <Text style={{ color: c.muted }}>of {formatTND(s.budgeted)}</Text>
            </Text>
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
                Spending faster than the month: {s.usedPercent}% used, {pace(s, today).elapsedPercent}% of the month gone.
              </Text>
            ) : null}
          </View>
        );
      })}

      {source === "synced" && loading && envelopes.length === 0 ? null : (
        <Link
          href="/edit-envelope"
          style={[styles.addEnvelope, { color: c.accent, borderColor: c.track }]}
          accessibilityRole="button"
        >
          Add envelope
        </Link>
      )}

      <View style={[styles.card, { backgroundColor: c.card }]}>
        <Text style={[styles.name, { color: c.text }]}>Recent expenses</Text>
        {recent.length === 0 ? (
          <Text style={[styles.small, { color: c.muted }]}>No expenses yet this month. Tap Add expense.</Text>
        ) : null}
        {recent.map((e) => {
          const envelopeName = envelopes.find((x) => x.id === e.envelopeId)?.name ?? "";
          return (
            <View key={e.id} style={styles.rowBetween}>
              <View style={styles.grow}>
                <Text style={[styles.small, { color: c.text }]} numberOfLines={1}>
                  {e.note ?? envelopeName}
                </Text>
                <Text style={[styles.small, { color: c.muted }]}>
                  {e.note ? `${envelopeName} · ${e.date}` : e.date}
                </Text>
              </View>
              <Text style={[styles.small, { color: c.text }]}>{formatTND(e.amount)}</Text>
            </View>
          );
        })}
      </View>

      {isConfigured ? (
        <View style={[styles.card, { backgroundColor: c.card }]}>
          {session ? (
            <>
              <Text style={[styles.small, { color: c.muted }]}>Signed in as {session.user.email}</Text>
              <Pressable onPress={() => signOut()} accessibilityRole="button">
                <Text style={[styles.small, { color: c.accent, fontWeight: "600" }]}>Sign out</Text>
              </Pressable>
            </>
          ) : (
            <Link href="/login" style={[styles.small, { color: c.accent, fontWeight: "600" }]}>
              Sign in to sync
            </Link>
          )}
        </View>
      ) : null}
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
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
  addEnvelope: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 12,
    paddingVertical: 14,
  },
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
