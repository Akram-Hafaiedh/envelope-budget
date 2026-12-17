import { Redirect, Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GradientFill } from "../components/GradientFill";
import { Icon } from "../components/Icon";
import { PrimaryButton } from "../components/PrimaryButton";
import { AuthFormErrors, AuthMode, friendlyAuthError, isValidEmail, validateAuthForm } from "../core/authForm";
import { MIN_PASSWORD_LENGTH } from "../core/passwordForm";
import { sendPasswordReset, signIn, signUp, useAuth } from "../hooks/useAuth";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useT } from "../hooks/useT";
import { LANGUAGES } from "../i18n";
import { setLanguagePreference } from "../lib/languageStore";

/** Removes the browser's focus outline on web. Has no effect on the phone. */
const noOutline = Platform.select({ web: { outlineStyle: "none" } }) as object | undefined;

export default function LoginScreen() {
    const c = useTheme();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { t, lang } = useT();
    const { isConfigured, loading: authLoading, session } = useAuth();
    const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    // ?mode=signup opens straight on the create-account form (used by the welcome screen).
    const [mode, setMode] = useState<AuthMode>(modeParam === "signup" ? "signup" : "signin");
    const [focus, setFocus] = useState<"email" | "password" | null>(null);
    const [fieldErrors, setFieldErrors] = useState<AuthFormErrors>({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);

    // Already signed in: go to the envelopes.
    if (!authLoading && session) {
        return <Redirect href="/envelopes" />;
    }

    const isSignIn = mode === "signin";

    function switchMode() {
        setMode(isSignIn ? "signup" : "signin");
        setFieldErrors({});
        setError(null);
        setInfo(null);
    }

    async function submit() {
        if (busy) return;
        setError(null);
        setInfo(null);
        const errors = validateAuthForm(email, password, mode);
        setFieldErrors(errors);
        if (errors.email || errors.password) return;
        const e = email.trim();
        setBusy(true);
        if (isSignIn) {
            const result = await signIn(e, password);
            setBusy(false);
            if (result.error) {
                setError(friendlyAuthError(result.error));
                return;
            }
            router.replace("/envelopes");
            return;
        }
        const result = await signUp(e, password);
        setBusy(false);
        if (result.error) {
            setError(friendlyAuthError(result.error));
            return;
        }
        if (result.needsConfirmation) {
            setInfo(t("login.checkEmail"));
            setMode("signin");
            return;
        }
        router.replace("/envelopes");
    }

    async function forgot() {
        if (busy) return;
        setError(null);
        setInfo(null);
        if (!isValidEmail(email)) {
            setFieldErrors({ email: t("login.enterEmailFirst") });
            return;
        }
        setBusy(true);
        const result = await sendPasswordReset(email.trim());
        setBusy(false);
        if (result.error) setError(friendlyAuthError(result.error));
        else setInfo(t("login.resetSent", { email: email.trim() }));
    }

    const box = (field: "email" | "password", bad: boolean) => [
        styles.box,
        {
            backgroundColor: c.bg,
            borderColor: bad ? c.over : focus === field ? c.accent : c.track,
        },
        focus === field && !bad ? [styles.glow, { shadowColor: c.accent }] : null,
    ];

    return (
        <KeyboardAvoidingView style={[styles.screen, { backgroundColor: c.bg }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <Stack.Screen options={{ headerShown: false }} />
            {/* The clip box keeps the oversized curve from making the screen scroll sideways. */}
            <View style={styles.bandClip} pointerEvents="none">
                <View style={styles.band}>
                    <GradientFill stops={[{ offset: 0, color: c.heroA }, { offset: 1, color: c.heroB }]} />
                </View>
            </View>

            <ScrollView
                style={styles.scroll}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 }]}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.brand}>
                    <View style={styles.logo}>
                        <Icon name="envelope" color="#FFFFFF" size={26} strokeWidth={1.8} />
                    </View>
                    <Text style={styles.heading}>{isSignIn ? t("login.welcome") : t("login.createTitle")}</Text>
                    <Text style={styles.sub}>
                        {isSignIn ? t("login.subSignIn") : t("login.subSignUp")}
                    </Text>
                </View>

                {!isConfigured ? (
                    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                        <Text style={[styles.cardTitle, { color: c.text }]}>{t("login.notSetUp")}</Text>
                        <Text style={[styles.help, { color: c.muted }]}>
                            {t("login.notSetUpBody")}
                        </Text>
                        <PrimaryButton label={t("login.sample")} onPress={() => router.replace("/envelopes")} />
                    </View>
                ) : (
                    <>
                        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                            {error ? (
                                <View style={[styles.banner, { backgroundColor: tint(c.over, 0.12) }]} accessibilityRole="alert">
                                    <Icon name="close" color={c.over} size={16} strokeWidth={2.4} />
                                    <Text style={[styles.bannerText, { color: c.over }]}>{error}</Text>
                                </View>
                            ) : null}
                            {info ? (
                                <View style={[styles.banner, { backgroundColor: tint(c.accent, 0.12) }]}>
                                    <Icon name="check" color={c.accent} size={16} strokeWidth={2.4} />
                                    <Text style={[styles.bannerText, { color: c.accent }]}>{info}</Text>
                                </View>
                            ) : null}

                            <View style={styles.group}>
                                <Text style={[styles.label, { color: c.muted }]}>{t("login.email")}</Text>
                                <View style={box("email", !!fieldErrors.email)}>
                                    <TextInput
                                        style={[styles.input, { color: c.text }, noOutline]}
                                        value={email}
                                        onChangeText={(text) => {
                                            setEmail(text);
                                            setFieldErrors((f) => ({ ...f, email: undefined }));
                                        }}
                                        onFocus={() => setFocus("email")}
                                        onBlur={() => setFocus(null)}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        autoComplete="email"
                                        keyboardType="email-address"
                                        placeholder={t("login.emailPlaceholder")}
                                        placeholderTextColor={c.muted}
                                        selectionColor={c.accent}
                                        editable={!busy}
                                        accessibilityLabel={t("login.email")}
                                    />
                                </View>
                                {fieldErrors.email ? <Text style={[styles.fieldError, { color: c.over }]}>{fieldErrors.email}</Text> : null}
                            </View>

                            <View style={styles.group}>
                                <View style={styles.labelRow}>
                                    <Text style={[styles.label, { color: c.muted }]}>{t("login.password")}</Text>
                                    {isSignIn ? (
                                        <Pressable onPress={forgot} disabled={busy} accessibilityRole="button">
                                            <Text style={[styles.link, { color: c.accent }]}>{t("login.forgot")}</Text>
                                        </Pressable>
                                    ) : null}
                                </View>
                                <View style={box("password", !!fieldErrors.password)}>
                                    <TextInput
                                        style={[styles.input, { color: c.text }, noOutline]}
                                        value={password}
                                        onChangeText={(text) => {
                                            setPassword(text);
                                            setFieldErrors((f) => ({ ...f, password: undefined }));
                                        }}
                                        onFocus={() => setFocus("password")}
                                        onBlur={() => setFocus(null)}
                                        secureTextEntry={!showPassword}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        autoComplete={isSignIn ? "password" : "new-password"}
                                        placeholder="••••••••"
                                        placeholderTextColor={c.muted}
                                        selectionColor={c.accent}
                                        editable={!busy}
                                        onSubmitEditing={submit}
                                        accessibilityLabel={t("login.password")}
                                    />
                                    <Pressable
                                        onPress={() => setShowPassword((v) => !v)}
                                        hitSlop={10}
                                        accessibilityRole="button"
                                        accessibilityLabel={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                                    >
                                        <Icon name={showPassword ? "eyeOff" : "eye"} color={c.muted} size={22} strokeWidth={1.9} />
                                    </Pressable>
                                </View>
                                {fieldErrors.password ? (
                                    <Text style={[styles.fieldError, { color: c.over }]}>{fieldErrors.password}</Text>
                                ) : !isSignIn ? (
                                    <Text style={[styles.help, { color: c.muted }]}>At least {MIN_PASSWORD_LENGTH} characters.</Text>
                                ) : null}
                            </View>

                            <PrimaryButton label={isSignIn ? t("login.signIn") : t("login.createAccount")} onPress={submit} busy={busy || authLoading} />
                        </View>

                        <View style={styles.switchRow}>
                            <Text style={[styles.switchText, { color: c.muted }]}>{isSignIn ? t("login.newHere") : t("login.haveAccount")}</Text>
                            <Pressable onPress={switchMode} disabled={busy} accessibilityRole="button">
                                <Text style={[styles.switchLink, { color: c.accent }]}>{isSignIn ? t("login.createLink") : t("login.signIn")}</Text>
                            </Pressable>
                        </View>

                        <Pressable onPress={() => router.replace("/envelopes")} disabled={busy} accessibilityRole="button">
                            <Text style={[styles.skip, { color: c.muted }]}>{t("login.sample")}</Text>
                        </Pressable>
                    </>
                )}

                <View style={styles.langRow}>
                    {LANGUAGES.map((l) => (
                        <Pressable
                            key={l.code}
                            onPress={() => void setLanguagePreference(l.code)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: l.code === lang }}
                            accessibilityLabel={l.name}
                        >
                            <Text style={[styles.langText, { color: l.code === lang ? c.accent : c.muted, fontFamily: l.code === lang ? fonts.extrabold : fonts.bold }]}>
                                {l.name}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, overflow: "hidden" },
    scroll: { flex: 1, width: "100%" },
    bandClip: { position: "absolute", top: 0, left: 0, right: 0, height: 300, overflow: "hidden" },
    band: { position: "absolute", left: -80, right: -80, top: -160, height: 460, borderBottomLeftRadius: 600, borderBottomRightRadius: 600, overflow: "hidden" },
    content: { flexGrow: 1, paddingHorizontal: 24, gap: 22, maxWidth: 520, width: "100%", alignSelf: "center" },
    brand: { gap: 10 },
    logo: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.18)" },
    heading: { fontSize: 30, lineHeight: 36, fontFamily: fonts.extrabold, letterSpacing: -0.6, color: "#FFFFFF" },
    sub: { fontSize: 15, lineHeight: 21, fontFamily: fonts.semibold, color: "rgba(255,255,255,0.85)" },
    card: { gap: 16, padding: 20, borderRadius: 28, borderWidth: 1, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 4 },
    cardTitle: { fontSize: 17, fontFamily: fonts.extrabold },
    banner: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: 16 },
    bannerText: { flex: 1, fontSize: 13, lineHeight: 18, fontFamily: fonts.bold },
    group: { gap: 8 },
    labelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
    label: { fontSize: 13, fontFamily: fonts.bold },
    link: { fontSize: 13, fontFamily: fonts.extrabold },
    box: { height: 54, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5 },
    glow: { shadowOpacity: 0.22, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
    input: { flex: 1, minWidth: 0, fontSize: 16, fontFamily: fonts.semibold, paddingVertical: 0 },
    fieldError: { fontSize: 13, fontFamily: fonts.bold },
    help: { fontSize: 12, lineHeight: 17, fontFamily: fonts.semibold, paddingHorizontal: 4 },
    switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
    switchText: { fontSize: 14, fontFamily: fonts.semibold },
    switchLink: { fontSize: 14, fontFamily: fonts.extrabold },
    langRow: { flexDirection: "row", justifyContent: "center", gap: 20 },
    langText: { fontSize: 13 },
    skip: { textAlign: "center", fontSize: 13, fontFamily: fonts.bold },
});
