import { Link, Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { Icon, UiIconName } from "../components/Icon";
import { PressableScale } from "../components/PressableScale";
import { PrimaryButton } from "../components/PrimaryButton";
import { TopBar } from "../components/TopBar";
import { findCurrency } from "../core/currency";
import { initialOf, shownName, ThemePreference, validateDisplayName } from "../core/profile";
import { signOut, useAuth } from "../hooks/useAuth";
import { findLanguage, localizeError, MessageKey } from "../i18n";
import { useLanguage, useT } from "../hooks/useT";
import { useMoney } from "../hooks/useMoney";
import { useProfile } from "../hooks/useProfile";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { saveProfile } from "../lib/profileStore";
import { deleteAccount } from "../lib/account";

/** Removes the browser's focus outline on web. Has no effect on the phone. */
const noOutline = Platform.select({ web: { outlineStyle: "none" } }) as object | undefined;

const CHOICES: { value: ThemePreference; label: "profile.system" | "profile.light" | "profile.dark"; icon: UiIconName }[] = [
    { value: "system", label: "profile.system", icon: "monitor" },
    { value: "light", label: "profile.light", icon: "sun" },
    { value: "dark", label: "profile.dark", icon: "moon" },
];

export default function ProfileScreen() {
    const c = useTheme();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { session } = useAuth();
    const { t, lang } = useT();
    const language = useLanguage();
    const { plain: plainMoney } = useMoney();
    const profile = useProfile();
    const email = session?.user.email ?? "";

    const [name, setName] = useState(profile.displayName);
    const [focused, setFocused] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [themeError, setThemeError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");

    function back() {
        if (router.canGoBack()) router.back();
        else router.replace("/envelopes");
    }

    async function pickTheme(theme: ThemePreference) {
        if (theme === profile.theme) return;
        setThemeError(null);
        const result = await saveProfile({ theme });
        if (!result.ok) setThemeError(t("common.couldNotSave", { error: localizeError(result.error, lang) }));
    }

    async function save() {
        if (busy) return;
        const checked = validateDisplayName(name);
        if (!checked.ok) {
            setError(checked.error);
            return;
        }
        setBusy(true);
        setError(null);
        const result = await saveProfile({ displayName: checked.name });
        setBusy(false);
        if (!result.ok) {
            setError(t("common.couldNotSave", { error: localizeError(result.error, lang) }));
            return;
        }
        back();
    }

    async function leave() {
        await signOut();
        router.replace("/envelopes");
    }

    async function removeAccount() {
        setBusy(true);
        setError(null);
        const result = await deleteAccount(deletePassword);
        setBusy(false);
        if (result.error) {
            setDeleteOpen(false);
            setDeletePassword("");
            setError(localizeError(result.error, lang));
            return;
        }
        await signOut();
        router.replace("/envelopes");
    }

    const display = shownName(profile.displayName, email, lang);

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView
                contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
            >
                <TopBar icon="back" onPress={back} title={t("profile.title")} />

                {!session ? (
                    <View style={[styles.signedOut, { backgroundColor: c.card, borderColor: c.track }]}>
                        <Text style={[styles.signedOutTitle, { color: c.text }]}>{t("profile.notSignedIn")}</Text>
                        <Text style={[styles.hint, { color: c.muted }]}>
                            {t("profile.notSignedInBody")}
                        </Text>
                        <Link href="/login" style={[styles.link, { color: c.accent }]} accessibilityRole="button">
                            {t("common.signIn")}
                        </Link>
                    </View>
                ) : (
                    <>
                        <View style={styles.who}>
                            <View style={[styles.avatar, { backgroundColor: tint(c.accent, 0.16) }]}>
                                <Text style={[styles.avatarText, { color: c.accent }]}>{initialOf(display)}</Text>
                            </View>
                            <View style={styles.whoText}>
                                <Text style={[styles.whoName, { color: c.text }]} numberOfLines={1}>
                                    {display}
                                </Text>
                                <Text style={[styles.hint, { color: c.muted }]}>{t("profile.signedIn")}</Text>
                            </View>
                        </View>

                        <View style={styles.group}>
                            <Text style={[styles.label, { color: c.muted }]}>{t("profile.displayName")}</Text>
                            <View
                                style={[
                                    styles.box,
                                    { backgroundColor: c.card, borderColor: error ? c.over : focused ? c.accent : c.track },
                                ]}
                            >
                                <TextInput
                                    style={[styles.input, { color: c.text }, noOutline]}
                                    value={name}
                                    onChangeText={(text) => {
                                        setName(text);
                                        setError(null);
                                    }}
                                    onFocus={() => setFocused(true)}
                                    onBlur={() => setFocused(false)}
                                    placeholder={t("profile.namePlaceholder")}
                                    placeholderTextColor={c.muted}
                                    selectionColor={c.accent}
                                    accessibilityLabel={t("profile.displayName")}
                                />
                            </View>
                            {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}
                        </View>

                        <View style={styles.group}>
                            <Text style={[styles.label, { color: c.muted }]}>{t("profile.appearance")}</Text>
                            <View style={[styles.segment, { backgroundColor: c.card, borderColor: c.track }]}>
                                {CHOICES.map((choice) => {
                                    const active = profile.theme === choice.value;
                                    return (
                                        <PressableScale
                                            key={choice.value}
                                            haptic
                                            onPress={() => void pickTheme(choice.value)}
                                            style={[
                                                styles.option,
                                                {
                                                    backgroundColor: active ? tint(c.accent, 0.14) : "transparent",
                                                    borderColor: active ? c.accent : "transparent",
                                                },
                                            ]}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: active }}
                                            accessibilityLabel={t(choice.label)}
                                        >
                                            <Icon name={choice.icon} color={active ? c.accent : c.text} size={22} strokeWidth={1.9} />
                                            <Text
                                                style={[
                                                    styles.optionText,
                                                    { color: active ? c.accent : c.text, fontFamily: active ? fonts.extrabold : fonts.bold },
                                                ]}
                                            >
                                                {t(choice.label)}
                                            </Text>
                                        </PressableScale>
                                    );
                                })}
                            </View>
                            <View style={styles.noteRow}>
                                <View style={[styles.dot, { backgroundColor: themeError ? c.over : c.accent }]} />
                                <Text style={[styles.hint, { color: themeError ? c.over : c.muted, flex: 1 }]}>
                                    {themeError ?? t("profile.themeSaved")}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.group}>
                            <Text style={[styles.label, { color: c.muted }]}>{t("profile.account")}</Text>
                            <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                                <View style={styles.row}>
                                    <Text style={[styles.rowLabel, { color: c.text }]}>{t("profile.email")}</Text>
                                    <Text style={[styles.rowValue, { color: c.muted }]} numberOfLines={1}>
                                        {email}
                                    </Text>
                                </View>
                                <PressableScale
                                    onPress={() => router.push("/change-password")}
                                    style={[styles.row, styles.rowBorder, { borderTopColor: c.track }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("profile.changePassword")}
                                >
                                    <Text style={[styles.rowLabel, { color: c.text }]}>{t("profile.password")}</Text>
                                    <View style={styles.change}>
                                        <Text style={[styles.rowValue, { color: c.accent, fontFamily: fonts.bold }]}>{t("profile.change")}</Text>
                                        <Icon name="chevron" color={c.accent} size={16} strokeWidth={2.4} />
                                    </View>
                                </PressableScale>
                                <PressableScale
                                    onPress={() => router.push("/currency")}
                                    style={[styles.row, styles.rowBorder, { borderTopColor: c.track }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("profile.changeCurrency")}
                                >
                                    <Text style={[styles.rowLabel, { color: c.text }]}>{t("profile.currency")}</Text>
                                    <View style={styles.change}>
                                        <Text style={[styles.rowValue, { color: c.muted }]}>
                                            {findCurrency(profile.currency) ? t(`cur.${profile.currency}` as MessageKey) : profile.currency} ({profile.currency})
                                        </Text>
                                        <Icon name="chevron" color={c.muted} size={16} strokeWidth={2.4} />
                                    </View>
                                </PressableScale>
                                <PressableScale
                                    onPress={() => router.push("/language")}
                                    style={[styles.row, styles.rowBorder, { borderTopColor: c.track }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("profile.changeLanguage")}
                                >
                                    <Text style={[styles.rowLabel, { color: c.text }]}>{t("profile.language")}</Text>
                                    <View style={styles.change}>
                                        <Text style={[styles.rowValue, { color: c.muted }]}>
                                            {language.preference === "system" ? t("language.system") : findLanguage(language.preference).name}
                                        </Text>
                                        <Icon name="chevron" color={c.muted} size={16} strokeWidth={2.4} />
                                    </View>
                                </PressableScale>
                                <PressableScale
                                    onPress={() => router.push("/number-format")}
                                    style={[styles.row, styles.rowBorder, { borderTopColor: c.track }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("profile.changeNumberFormat")}
                                >
                                    <Text style={[styles.rowLabel, { color: c.text }]}>{t("profile.numberFormat")}</Text>
                                    <View style={styles.change}>
                                        <Text style={[styles.rowValue, { color: c.muted }]} numberOfLines={1}>
                                            {plainMoney(1234567)}
                                        </Text>
                                        <Icon name="chevron" color={c.muted} size={16} strokeWidth={2.4} />
                                    </View>
                                </PressableScale>
                            </View>
                        </View>

                        <View style={styles.footer}>
                            <PrimaryButton label={t("profile.save")} onPress={save} busy={busy} />
                            <PressableScale onPress={leave} style={styles.signOut} accessibilityRole="button">
                                <Text style={[styles.signOutText, { color: c.over }]}>{t("profile.signOut")}</Text>
                            </PressableScale>
                            <PressableScale onPress={() => setDeleteOpen(true)} style={styles.signOut} accessibilityRole="button">
                                <Text style={[styles.signOutText, { color: c.over }]}>{t("profile.deleteAccount")}</Text>
                            </PressableScale>
                        </View>
                    </>
                )}
            </ScrollView>

            <ConfirmDialog
                visible={deleteOpen}
                title={t("profile.deleteAccount")}
                message={t("profile.deleteAccountInfo")}
                confirmLabel={t("common.delete")}
                busy={busy}
                password={{ value: deletePassword, onChange: setDeletePassword, placeholder: t("profile.deletePassword") }}
                onConfirm={removeAccount}
                onCancel={() => {
                    setDeleteOpen(false);
                    setDeletePassword("");
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: 20, gap: 20 },
    signedOut: { padding: 20, borderRadius: 24, borderWidth: 1, gap: 8 },
    signedOutTitle: { fontSize: 17, fontFamily: fonts.extrabold },
    link: { fontSize: 15, fontFamily: fonts.extrabold, paddingTop: 4 },
    who: { flexDirection: "row", alignItems: "center", gap: 16 },
    avatar: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
    avatarText: { fontSize: 22, fontFamily: fonts.extrabold },
    whoText: { flex: 1, minWidth: 0, gap: 3 },
    whoName: { fontSize: 22, lineHeight: 26, fontFamily: fonts.extrabold, letterSpacing: -0.2 },
    group: { gap: 8 },
    label: { fontSize: 13, fontFamily: fonts.bold },
    box: { height: 56, justifyContent: "center", paddingHorizontal: 18, borderRadius: 16, borderWidth: 1.5 },
    input: { fontSize: 17, fontFamily: fonts.bold, paddingVertical: 0 },
    error: { fontSize: 13, fontFamily: fonts.bold },
    hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
    segment: { flexDirection: "row", gap: 6, padding: 5, borderRadius: 20, borderWidth: 1 },
    option: { flex: 1, height: 72, borderRadius: 16, borderWidth: 1.5, alignItems: "center", justifyContent: "center", gap: 6 },
    optionText: { fontSize: 13 },
    noteRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    dot: { width: 7, height: 7, borderRadius: 4 },
    card: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
    row: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 18 },
    rowBorder: { borderTopWidth: 1 },
    rowLabel: { fontSize: 15, fontFamily: fonts.bold },
    rowValue: { fontSize: 15, fontFamily: fonts.semibold, flexShrink: 1 },
    change: { flexDirection: "row", alignItems: "center", gap: 6 },
    footer: { marginTop: "auto", gap: 12, paddingTop: 8 },
    signOut: { height: 52, alignItems: "center", justifyContent: "center" },
    signOutText: { fontSize: 15, fontFamily: fonts.extrabold },
});
