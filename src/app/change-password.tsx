import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../components/Icon";
import { PrimaryButton } from "../components/PrimaryButton";
import { TopBar } from "../components/TopBar";
import { MIN_PASSWORD_LENGTH, passwordRules, validatePasswordChange } from "../core/passwordForm";
import { fonts, useTheme } from "../hooks/useTheme";
import { changePassword } from "../lib/account";

/** Removes the browser's focus outline on web. Has no effect on the phone. */
const noOutline = Platform.select({ web: { outlineStyle: "none" } }) as object | undefined;

type Field = "current" | "next" | "repeat";

export default function ChangePasswordScreen() {
    const c = useTheme();
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const [values, setValues] = useState<Record<Field, string>>({ current: "", next: "", repeat: "" });
    const [focus, setFocus] = useState<Field | null>(null);
    const [shown, setShown] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);

    const rules = passwordRules(values.current, values.next, values.repeat);

    function back() {
        if (router.canGoBack()) router.back();
        else router.replace("/profile");
    }

    function change(field: Field, text: string) {
        setValues((v) => ({ ...v, [field]: text }));
        setError(null);
    }

    async function save() {
        if (busy) return;
        const checked = validatePasswordChange(values.current, values.next, values.repeat);
        if (!checked.ok) {
            setError(checked.error);
            return;
        }
        setBusy(true);
        setError(null);
        const result = await changePassword(values.current, values.next);
        setBusy(false);
        if (result.error) {
            setError(result.error);
            return;
        }
        setDone(true);
        setTimeout(back, 1200);
    }

    const box = (field: Field) => [
        styles.box,
        { backgroundColor: c.card, borderColor: focus === field ? c.accent : c.track },
    ];

    const input = (field: Field, label: string, placeholder: string, withEye: boolean, autoFocus = false) => (
        <View style={styles.group}>
            <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
            <View style={box(field)}>
                <TextInput
                    style={[styles.input, { color: c.text }, noOutline]}
                    value={values[field]}
                    onChangeText={(t) => change(field, t)}
                    onFocus={() => setFocus(field)}
                    onBlur={() => setFocus(null)}
                    placeholder={placeholder}
                    placeholderTextColor={c.muted}
                    secureTextEntry={!shown}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={field === "current" ? "current-password" : "new-password"}
                    autoFocus={autoFocus}
                    selectionColor={c.accent}
                    accessibilityLabel={label}
                />
                {withEye ? (
                    <Pressable
                        onPress={() => setShown((s) => !s)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={shown ? "Hide passwords" : "Show passwords"}
                    >
                        <Icon name={shown ? "eyeOff" : "eye"} color={c.muted} size={22} strokeWidth={1.9} />
                    </Pressable>
                ) : null}
            </View>
        </View>
    );

    const rule = (ok: boolean, text: string) => (
        <View style={styles.ruleRow}>
            {ok ? (
                <Icon name="check" color={c.accent} size={18} strokeWidth={2.4} />
            ) : (
                <View style={styles.ruleEmpty}>
                    <View style={[styles.ruleCircle, { borderColor: c.muted }]} />
                </View>
            )}
            <Text style={[styles.ruleText, { color: ok ? c.accent : c.muted }]}>{text}</Text>
        </View>
    );

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView
                contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
            >
                <TopBar icon="back" onPress={back} title="Change password" />

                {input("current", "Current password", "Your current password", false, true)}
                {input("next", "New password", `At least ${MIN_PASSWORD_LENGTH} characters`, true)}
                {input("repeat", "Repeat new password", "Type it again", false)}

                <View style={styles.rules}>
                    {rule(rules.long, `At least ${MIN_PASSWORD_LENGTH} characters`)}
                    {rule(rules.matches, "Both new passwords match")}
                    {rule(rules.different, "Different from your current password")}
                </View>

                {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}
                {done ? <Text style={[styles.error, { color: c.accent }]}>Password updated.</Text> : null}

                <View style={styles.footer}>
                    <PrimaryButton label="Update password" onPress={save} busy={busy} />
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
    group: { gap: 8 },
    label: { fontSize: 13, fontFamily: fonts.bold },
    box: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1.5 },
    input: { flex: 1, fontSize: 17, fontFamily: fonts.bold, paddingVertical: 0 },
    rules: { gap: 10, paddingHorizontal: 4 },
    ruleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    ruleEmpty: { width: 18, height: 18, alignItems: "center", justifyContent: "center" },
    ruleCircle: { width: 8, height: 8, borderRadius: 4, borderWidth: 2 },
    ruleText: { fontSize: 14, fontFamily: fonts.bold },
    error: { fontSize: 13, fontFamily: fonts.bold },
    footer: { marginTop: "auto", paddingTop: 8 },
});
