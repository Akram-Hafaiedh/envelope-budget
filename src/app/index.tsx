import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { formatTND, sum, toMillimes } from "../core/money";

// Phase 0 check that the money core runs on the phone, plus a way into the envelope list.
const EXAMPLE = sum([toMillimes("450"), toMillimes("32.5"), toMillimes("6.500")]);

export default function Home() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Envelope Budget</Text>
      <Text style={styles.amount}>{formatTND(EXAMPLE)}</Text>
      <Link href="/envelopes" style={styles.link}>
        View this month's envelopes
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: "600" },
  amount: { fontSize: 32, fontVariant: ["tabular-nums"] },
  link: { fontSize: 16, color: "#1f7a5c", paddingVertical: 8 },
});
