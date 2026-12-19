import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "../components/PressableScale";
import { TopBar } from "../components/TopBar";
import { DECIMAL_OPTIONS, formatForLang, GROUP_OPTIONS, NumberFormat } from "../core/numberFormat";
import { formatMoney } from "../core/money";
import { useNumberFormat } from "../hooks/useNumberFormat";
import { useProfile } from "../hooks/useProfile";
import { useT } from "../hooks/useT";
import { fonts, useTheme } from "../hooks/useTheme";
import { MessageKey } from "../i18n";
import { setNumberFormatPreference } from "../lib/numberFormatStore";

const GROUP_LABELS: Record<string, MessageKey> = {
    "": "numfmt.optNone",
    " ": "numfmt.optSpace",
    ",": "numfmt.optComma",
    ".": "numfmt.optDot",
    "'": "numfmt.optApostrophe",
};
const DECIMAL_LABELS: Record<string, MessageKey> = {
    ".": "numfmt.optPoint",
    ",": "numfmt.optComma",
};
/** What each thousands option looks like inside a number. */
const GROUP_PREVIEWS: Record<string, string> = {
    "": "1234",
    " ": "1 234",
    ",": "1,234",
    ".": "1.234",
    "'": "1'234",
};

/** Pick how amounts are written. Saved on this phone, like the language; "same as the language" is the default. */
export default function NumberFormatScreen() {
    const c = useTheme();
    const { currency } = useProfile();
    const { t, lang } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { custom, format } = useNumberFormat();

    // The picks stay local until Save; `format` only changes when the store does (e.g. hydration).
    const [draft, setDraft] = useState<NumberFormat>(format);
    useEffect(() => setDraft(format), [format]);

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace("/profile");
    }

    function save() {
        const same = draft.group === formatForLang(lang).group && draft.decimal === formatForLang(lang).decimal && draft.trim === formatForLang(lang).trim;
        void setNumberFormatPreference(same ? null : draft);
        close();
    }

    const chip = (active: boolean, label: string, a11y: string, onPress: () => void, wide = false) => (
        <PressableScale
            key={a11y}
            onPress={onPress}
            style={[styles.chip, wide && styles.chipWide, { backgroundColor: active ? c.accent : c.card, borderColor: active ? c.accent : c.track }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={a11y}
        >
            <Text style={[styles.chipText, { color: active ? c.onAccent : c.text }]}>{label}</Text>
        </PressableScale>
    );

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}>
                <TopBar icon="back" onPress={close} title={t("numfmt.title")} />

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    <Text style={[styles.preview, { color: c.text }]}>{formatMoney(1234567, currency, draft)}</Text>
                    <Text style={[styles.previewLabel, { color: c.muted }]}>{t("numfmt.preview")}</Text>
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("numfmt.decimal")}</Text>
                    <View style={styles.chips}>
                        {DECIMAL_OPTIONS.map((d) =>
                            chip(draft.decimal === d, d, t(DECIMAL_LABELS[d]), () => setDraft({ ...draft, decimal: d })),
                        )}
                    </View>
                </View>

                <View style={styles.group}>
                    <Text style={[styles.label, { color: c.muted }]}>{t("numfmt.thousands")}</Text>
                    <View style={styles.chips}>
                        {GROUP_OPTIONS.map((g) =>
                            chip(
                                draft.group === g,
                                GROUP_PREVIEWS[g] ?? g,
                                t(GROUP_LABELS[g]),
                                () => setDraft({ ...draft, group: g }),
                                true,
                            ),
                        )}
                    </View>
                </View>

                <View style={[styles.trimCard, { backgroundColor: c.card, borderColor: c.track }]}>
                    <View style={styles.trimText}>
                        <Text style={[styles.trimTitle, { color: c.text }]}>{t("numfmt.trim")}</Text>
                        <Text style={[styles.hint, { color: c.muted }]}>{t("numfmt.trimHint")}</Text>
                    </View>
                    <Switch
                        value={draft.trim}
                        onValueChange={(trim) => setDraft({ ...draft, trim })}
                        trackColor={{ true: c.accent, false: c.track }}
                        accessibilityLabel={t("numfmt.trim")}
                    />
                </View>

                {custom ? (
                    <PressableScale
                        onPress={() => setDraft(formatForLang(lang))}
                        accessibilityRole="button"
                        style={styles.defaultRow}
                    >
                        <Text style={[styles.defaultText, { color: c.accent }]}>{t("numfmt.default")}</Text>
                    </PressableScale>
                ) : null}

                <PressableScale onPress={save} accessibilityRole="button" style={[styles.save, { backgroundColor: c.accent }]}>
                    <Text style={[styles.saveText, { color: c.onAccent }]}>{t("numfmt.save")}</Text>
                </PressableScale>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
    card: { padding: 20, borderRadius: 24, borderWidth: 1, alignItems: "center", gap: 4 },
    preview: { fontSize: 34, fontFamily: fonts.extrabold, fontVariant: ["tabular-nums"] },
    previewLabel: { fontSize: 12, fontFamily: fonts.bold, textTransform: "uppercase", letterSpacing: 0.6 },
    group: { gap: 8 },
    label: { fontSize: 13, fontFamily: fonts.bold },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { minWidth: 52, height: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    chipWide: { flexGrow: 1 },
    chipText: { fontSize: 15, fontFamily: fonts.bold, fontVariant: ["tabular-nums"] },
    trimCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, borderWidth: 1 },
    trimText: { flex: 1, minWidth: 0, gap: 4 },
    trimTitle: { fontSize: 15, fontFamily: fonts.extrabold },
    hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
    defaultRow: { alignItems: "center", paddingVertical: 12 },
    defaultText: { fontSize: 15, fontFamily: fonts.extrabold },
    save: { height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    saveText: { fontSize: 16, fontFamily: fonts.extrabold },
});
