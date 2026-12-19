import { useEffect, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { canViewMonth } from "../core/months";
import { useT } from "../hooks/useT";
import { monthShort } from "../i18n";
import { fonts, useTheme } from "../hooks/useTheme";
import { BlurBackdrop } from "./BlurBackdrop";
import { CloseBadge } from "./CloseBadge";
import { PressableScale } from "./PressableScale";

/** Years shown at once in the picker: two rows of four. The arrows slide the window one year. */
const YEARS_PER_ROW = 4;
const YEARS_AT_ONCE = YEARS_PER_ROW * 2;

/**
 * Bottom sheet to jump to any month, past or future. A year strip (like a date picker's) picks the year,
 * then the twelve month chips below pick the month. Picking calls `onPick`.
 */
export function MonthPicker({
    visible,
    selected,
    onPick,
    onClose,
}: {
    visible: boolean;
    /** "YYYY-MM" currently shown: its year and month start highlighted. */
    selected: string;
    onPick: (month: string) => void;
    onClose: () => void;
}) {
    const c = useTheme();
    const { t, lang } = useT();
    const insets = useSafeAreaInsets();
    const selectedYear = Number(selected.slice(0, 4));

    const [year, setYear] = useState(selectedYear);
    const [windowStart, setWindowStart] = useState(selectedYear - 3);

    // Reopening the sheet always starts on the month that is shown.
    useEffect(() => {
        if (visible) {
            setYear(selectedYear);
            setWindowStart(selectedYear - 3);
        }
    }, [visible, selectedYear]);

    const years = Array.from({ length: YEARS_AT_ONCE }, (_, i) => windowStart + i);
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);

    const yearChip = (y: number) => {
        const active = y === year;
        return (
            <PressableScale
                key={y}
                onPress={() => setYear(y)}
                style={[styles.yearChip, { backgroundColor: active ? c.accent : c.card, borderColor: active ? c.accent : c.track }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
            >
                <Text style={[styles.yearChipText, { color: active ? c.onAccent : c.text, fontFamily: active ? fonts.extrabold : fonts.bold }]}>
                    {y}
                </Text>
            </PressableScale>
        );
    };

    return (
        <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
            <View style={styles.backdrop}>
                <BlurBackdrop onPress={onClose} accessibilityLabel={t("common.close")} />
                <View style={[styles.sheet, { backgroundColor: c.bg, borderColor: c.track, paddingBottom: insets.bottom + 16 }]}>
                    <View style={styles.pickerTop}>
                        <View style={styles.topSpacer} />
                        <Text style={[styles.pickerTitle, { color: c.text }]} numberOfLines={1}>
                            {t("month.pick")}
                        </Text>
                        <CloseBadge onPress={onClose} />
                    </View>
                    <View style={styles.yearNav}>
                        <PressableScale
                            onPress={() => setWindowStart((s) => s - 1)}
                            style={[styles.arrow, { backgroundColor: c.card, borderColor: c.track }]}
                            accessibilityRole="button"
                            accessibilityLabel={t("month.yearBack")}
                        >
                            <Text style={[styles.arrowText, { color: c.accent }]}>‹</Text>
                        </PressableScale>
                        <View style={styles.yearGrid}>{years.map(yearChip)}</View>
                        <PressableScale
                            onPress={() => setWindowStart((s) => s + 1)}
                            style={[styles.arrow, { backgroundColor: c.card, borderColor: c.track }]}
                            accessibilityRole="button"
                            accessibilityLabel={t("month.yearForward")}
                        >
                            <Text style={[styles.arrowText, { color: c.accent }]}>›</Text>
                        </PressableScale>
                    </View>
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                        <View style={styles.grid}>
                            {months.map((m) => {
                                const monthNumber = Number(m.slice(5));
                                const active = m === selected;
                                const allowed = canViewMonth(m);
                                return (
                                    <PressableScale
                                        key={m}
                                        onPress={() => allowed && onPick(m)}
                                        disabled={!allowed}
                                        style={[
                                            styles.chip,
                                            {
                                                backgroundColor: active ? c.accent : c.card,
                                                borderColor: active ? c.accent : c.track,
                                                opacity: allowed ? 1 : 0.35,
                                            },
                                        ]}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: active, disabled: !allowed }}
                                        accessibilityLabel={monthShort(lang, monthNumber)}
                                    >
                                        <Text
                                            style={[
                                                styles.chipText,
                                                { color: active ? c.onAccent : c.text, fontFamily: active ? fonts.extrabold : fonts.bold },
                                            ]}
                                        >
                                            {monthShort(lang, monthNumber)}
                                        </Text>
                                    </PressableScale>
                                );
                            })}
                        </View>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "flex-end" },
    sheet: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderWidth: 1,
        borderBottomWidth: 0,
        paddingHorizontal: 20,
        paddingTop: 14,
        gap: 16,
    },
    pickerTop: { flexDirection: "row", alignItems: "center", height: 44 },
    topSpacer: { width: 30 },
    pickerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontFamily: fonts.extrabold },
    yearNav: { flexDirection: "row", alignItems: "center", gap: 8 },
    arrow: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    arrowText: { fontSize: 22, fontFamily: fonts.bold, marginTop: -2 },
    yearGrid: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
    yearChip: { flexBasis: "23%", flexGrow: 1, height: 40, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    yearChipText: { fontSize: 14 },
    scroll: { paddingBottom: 8 },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
        flexBasis: "30%",
        flexGrow: 1,
        height: 44,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    chipText: { fontSize: 13 },
});
