import AsyncStorage from "@react-native-async-storage/async-storage";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GradientFill } from "../components/GradientFill";
import { Icon, UiIconName } from "../components/Icon";
import { PrimaryButton } from "../components/PrimaryButton";
import { PressableScale } from "../components/PressableScale";
import { useAuth } from "../hooks/useAuth";
import { fonts, tint, useTheme } from "../hooks/useTheme";
import { useT } from "../hooks/useT";
import type { MessageKey } from "../i18n";
import { hasSeenWelcome, markWelcomeSeen } from "../lib/onboarding";

/**
 * The smart entry point. Signed in (with or without data): straight to the Home,
 * which already shows the new-account empty state. Signed out: the welcome screen
 * on the very first launch, then remembered so sample-data users are not asked again.
 */
export default function Index() {
    const { loading, session } = useAuth();
    const [seen, setSeen] = useState<boolean | null>(null);

    useEffect(() => {
        let live = true;
        void hasSeenWelcome(AsyncStorage).then((v) => {
            if (live) setSeen(v);
        });
        return () => {
            live = false;
        };
    }, []);

    if (loading || seen === null) return null;
    if (session || seen) return <Redirect href="/envelopes" />;
    return <Welcome />;
}

const BULLETS: { icon: UiIconName; key: MessageKey }[] = [
    { icon: "coins", key: "welcome.bulletIncome" },
    { icon: "envelope", key: "welcome.bulletEnvelopes" },
    { icon: "check", key: "welcome.bulletTrack" },
];

/** One short screen that teaches the envelope method, then offers the three ways in. */
function Welcome() {
    const c = useTheme();
    const { t } = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();

    function leave(path: "/login" | "/envelopes", params?: { mode: "signup" }) {
        void markWelcomeSeen(AsyncStorage);
        if (path === "/envelopes") router.replace("/envelopes");
        else router.push({ pathname: "/login", params });
    }

    return (
        <View style={[styles.screen, { backgroundColor: c.bg }]}>
            <View style={styles.bandClip} pointerEvents="none">
                <View style={styles.band}>
                    <GradientFill stops={[{ offset: 0, color: c.heroA }, { offset: 1, color: c.heroB }]} />
                </View>
            </View>

            <ScrollView
                style={styles.scroll}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 }]}
            >
                <View style={styles.brand}>
                    <View style={[styles.logo, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
                        <Icon name="envelope" color="#FFFFFF" size={26} strokeWidth={1.8} />
                    </View>
                    <Text style={styles.heading}>{t("welcome.title")}</Text>
                </View>

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    {BULLETS.map((b, index) => (
                        <View key={b.key} style={[styles.bullet, index > 0 && { borderTopWidth: 1, borderTopColor: c.track }]}>
                            <View style={[styles.bulletIcon, { backgroundColor: tint(c.accent, 0.14) }]}>
                                <Icon name={b.icon} color={c.accent} size={20} strokeWidth={2} />
                            </View>
                            <Text style={[styles.bulletText, { color: c.text }]}>{t(b.key)}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.actions}>
                    <PrimaryButton label={t("welcome.create")} onPress={() => leave("/login", { mode: "signup" })} />
                    <PressableScale
                        onPress={() => leave("/envelopes")}
                        style={[styles.secondary, { backgroundColor: c.card, borderColor: c.track }]}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.secondaryText, { color: c.text }]}>{t("welcome.sample")}</Text>
                    </PressableScale>
                </View>

                <View style={styles.switchRow}>
                    <Text style={[styles.switchText, { color: c.muted }]}>{t("welcome.haveAccount")}</Text>
                    <Pressable onPress={() => leave("/login")} accessibilityRole="button">
                        <Text style={[styles.switchLink, { color: c.accent }]}>{t("welcome.signIn")}</Text>
                    </Pressable>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, overflow: "hidden" },
    scroll: { flex: 1, width: "100%" },
    bandClip: { position: "absolute", top: 0, left: 0, right: 0, height: 300, overflow: "hidden" },
    band: { position: "absolute", left: -80, right: -80, top: -160, height: 460, borderBottomLeftRadius: 600, borderBottomRightRadius: 600, overflow: "hidden" },
    content: { flexGrow: 1, paddingHorizontal: 24, gap: 22, maxWidth: 520, width: "100%", alignSelf: "center" },
    brand: { gap: 14 },
    logo: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    heading: { fontSize: 30, lineHeight: 36, fontFamily: fonts.extrabold, letterSpacing: -0.6, color: "#FFFFFF" },
    card: { gap: 0, paddingVertical: 6, borderRadius: 24, borderWidth: 1, overflow: "hidden" },
    bullet: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
    bulletIcon: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
    bulletText: { flex: 1, fontSize: 15, lineHeight: 21, fontFamily: fonts.semibold },
    actions: { gap: 12 },
    secondary: { height: 54, borderRadius: 27, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    secondaryText: { fontSize: 16, fontFamily: fonts.extrabold },
    switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
    switchText: { fontSize: 14, fontFamily: fonts.semibold },
    switchLink: { fontSize: 14, fontFamily: fonts.extrabold },
});
