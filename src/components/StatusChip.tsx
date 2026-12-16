import { StyleSheet, Text, View } from "react-native";

import type { EnvelopeStatus } from "../core/envelopes";
import { fonts, Theme, tint } from "../hooks/useTheme";

export type Chip = { label: string; color: string };

/** The small label under an envelope name, or null when there is nothing to say. */
export function chipFor(s: EnvelopeStatus, fast: boolean, c: Theme): Chip | null {
    if (s.level === "over") return null;
    if (fast) return { label: "Fast pace", color: c.warning };
    if (s.budgeted > 0 && s.remaining === 0) return { label: "Paid", color: c.accent };
    if (s.level === "warning") return { label: "Running low", color: c.warning };
    return null;
}

export function StatusChip({ chip }: { chip: Chip }) {
    return (
        <View style={[styles.chip, { backgroundColor: tint(chip.color, 0.14) }]}>
            <Text style={[styles.text, { color: chip.color }]}>{chip.label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    chip: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999 },
    text: { fontSize: 11, fontFamily: fonts.extrabold },
});
