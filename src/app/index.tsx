import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { formatTND, sum, toMillimes } from "../core/money";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";

// Phase 0 check that the money core runs on the phone, plus a way into the app.
const EXAMPLE = sum([toMillimes("450"), toMillimes("32.5"), toMillimes("6.500")]);

export default function Home() {
  const c = useTheme();
  const { isConfigured, session } = useAuth();

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <Text style={[styles.title, { color: c.text }]}>Envelope Budget</Text>
      <Text style={[styles.amount, { color: c.text }]}>{formatTND(EXAMPLE)}</Text>
      <Link href="/envelopes" style={[styles.link, { color: c.accent }]}>
        View this month's envelopes
      </Link>
      {isConfigured && !session ? (
        <Link href="/login" style={[styles.link, { color: c.accent }]}>
          Sign in to sync
        </Link>
      ) : null}
      {session ? (
        <Text style={[styles.hint, { color: c.muted }]}>Signed in as {session.user.email}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: "600" },
  amount: { fontSize: 32, fontVariant: ["tabular-nums"] },
  link: { fontSize: 16, paddingVertical: 8 },
  hint: { fontSize: 13, marginTop: 8 },
});
