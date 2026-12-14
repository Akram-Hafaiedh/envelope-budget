import { Redirect, Stack, useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput
} from "react-native";

import { signIn, signUp, useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";

export default function LoginScreen() {
    const c = useTheme();
    const router = useRouter();
    const { isConfigured, loading: authLoading, session } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [mode, setMode] = useState<"signin" | "signup">("signin");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);

    // Already signed in → go to envelopes.
    if (!authLoading && session) {
        return <Redirect href="/envelopes" />;
    }

    async function submit() {
        setError(null);
        setInfo(null);
        const e = email.trim();
        if (!e || password.length < 6) {
            setError("Email and a password of at least 6 characters are required");
            return;
        }
        setBusy(true);
        if (mode === "signin") {
            const result = await signIn(e, password);
            setBusy(false);
            if (result.error) {
                setError(result.error);
                return;
            }
            router.replace("/envelopes");
            return;
        }
        const result = await signUp(e, password);
        setBusy(false);
        if (result.error) {
            setError(result.error);
            return;
        }
        if (result.needsConfirmation) {
            setInfo("Check your email to confirm the account, then sign in.");
            setMode("signin");
            return;
        }
        router.replace("/envelopes");
    }

    const input = [
        styles.input,
        { color: c.text, backgroundColor: c.card, borderColor: c.track },
    ];

    return (
        <KeyboardAvoidingView
            style={[styles.screen, { backgroundColor: c.bg }]}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <Stack.Screen options={{ title: mode === "signin" ? "Sign in" : "Create account" }} />

            <Text style={[styles.title, { color: c.text }]}>Envelope Budget</Text>
            <Text style={[styles.sub, { color: c.muted }]}>
                {isConfigured
                    ? "Your data stays in your Supabase project."
                    : "Supabase is not configured yet. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo."}
            </Text>

            {!isConfigured ? (
                <Pressable
                    style={[styles.button, { backgroundColor: c.accent }]}
                    onPress={() => router.replace("/envelopes")}
                >
                    <Text style={[styles.buttonText, { color: c.onAccent }]}>Continue with sample data</Text>
                </Pressable>
            ) : (
                <>
                    <Text style={[styles.label, { color: c.muted }]}>Email</Text>
                    <TextInput
                        style={input}
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        autoComplete="email"
                        keyboardType="email-address"
                        placeholder="you@example.com"
                        placeholderTextColor={c.muted}
                        editable={!busy}
                    />

                    <Text style={[styles.label, { color: c.muted }]}>Password</Text>
                    <TextInput
                        style={input}
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        autoComplete={mode === "signin" ? "password" : "new-password"}
                        placeholder="••••••••"
                        placeholderTextColor={c.muted}
                        editable={!busy}
                    />

                    {error ? <Text style={[styles.error, { color: c.over }]}>{error}</Text> : null}
                    {info ? <Text style={[styles.info, { color: c.ok }]}>{info}</Text> : null}

                    <Pressable
                        style={[styles.button, { backgroundColor: c.accent, opacity: busy ? 0.6 : 1 }]}
                        onPress={submit}
                        disabled={busy || authLoading}
                    >
                        {busy ? (
                            <ActivityIndicator color={c.onAccent} />
                        ) : (
                            <Text style={[styles.buttonText, { color: c.onAccent }]}>
                                {mode === "signin" ? "Sign in" : "Create account"}
                            </Text>
                        )}
                    </Pressable>

                    <Pressable
                        onPress={() => {
                            setMode(mode === "signin" ? "signup" : "signin");
                            setError(null);
                            setInfo(null);
                        }}
                        disabled={busy}
                    >
                        <Text style={[styles.switch, { color: c.accent }]}>
                            {mode === "signin" ? "Need an account? Sign up" : "Already have an account? Sign in"}
                        </Text>
                    </Pressable>

                    <Pressable onPress={() => router.replace("/envelopes")} disabled={busy}>
                        <Text style={[styles.skip, { color: c.muted }]}>Continue with sample data</Text>
                    </Pressable>
                </>
            )}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, justifyContent: "center", padding: 24, gap: 8 },
    title: { fontSize: 24, fontWeight: "600", marginBottom: 4 },
    sub: { fontSize: 14, marginBottom: 16, lineHeight: 20 },
    label: { fontSize: 13, marginTop: 8 },
    input: {
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 16,
    },
    button: {
        marginTop: 16,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: "center",
    },
    buttonText: { fontSize: 16, fontWeight: "600" },
    error: { fontSize: 13, marginTop: 4 },
    info: { fontSize: 13, marginTop: 4 },
    switch: { textAlign: "center", marginTop: 16, fontSize: 14 },
    skip: { textAlign: "center", marginTop: 24, fontSize: 13 },
});