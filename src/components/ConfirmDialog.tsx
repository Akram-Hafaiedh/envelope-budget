import { Modal, StyleSheet, Text, TextInput, View } from "react-native";

import { useT } from "../hooks/useT";
import { fonts, useTheme } from "../hooks/useTheme";
import { BlurBackdrop } from "./BlurBackdrop";
import { CloseBadge } from "./CloseBadge";
import { PressableScale } from "./PressableScale";

const CARD_WIDTH = 320;

/**
 * Centered confirmation dialog (same look as the info popover): dimmed backdrop, card with a title,
 * a message and Cancel / confirm buttons. `destructive` paints the confirm button with the "over" colour.
 */
export function ConfirmDialog({
    visible,
    title,
    message,
    confirmLabel,
    onConfirm,
    onCancel,
    busy = false,
    destructive = true,
    password,
}: {
    visible: boolean;
    title: string;
    message: string;
    /** Text on the confirm button, e.g. "Delete". */
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
    busy?: boolean;
    destructive?: boolean;
    /** When set, a password field appears and confirm stays disabled until it is filled. */
    password?: { value: string; onChange: (value: string) => void; placeholder: string };
}) {
    const c = useTheme();
    const { t } = useT();

    return (
        <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}>
            <View style={styles.backdrop}>
                <BlurBackdrop onPress={onCancel} accessibilityLabel={t("common.cancel")} />
                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.track }]}>
                    <CloseBadge onPress={onCancel} disabled={busy} style={styles.closeButton} />
                    <Text style={[styles.title, { color: c.text }]}>{title}</Text>
                    <Text style={[styles.message, { color: c.muted }]}>{message}</Text>
                    {password ? (
                        <TextInput
                            style={[styles.input, { backgroundColor: c.track, color: c.text }]}
                            value={password.value}
                            onChangeText={password.onChange}
                            placeholder={password.placeholder}
                            placeholderTextColor={c.muted}
                            secureTextEntry
                            autoCapitalize="none"
                            autoCorrect={false}
                            onSubmitEditing={() => {
                                if (!busy && password.value.length > 0) onConfirm();
                            }}
                            accessibilityLabel={password.placeholder}
                        />
                    ) : null}
                    <View style={styles.buttons}>
                        <PressableScale
                            onPress={onCancel}
                            disabled={busy}
                            style={[styles.button, { backgroundColor: c.track }]}
                            accessibilityRole="button"
                        >
                            <Text style={[styles.buttonText, { color: c.text }]}>{t("common.cancel")}</Text>
                        </PressableScale>
                        <PressableScale
                            onPress={onConfirm}
                            disabled={busy || (password !== undefined && password.value.length === 0)}
                            style={[
                                styles.button,
                                { backgroundColor: destructive ? c.over : c.accent },
                            ]}
                            accessibilityRole="button"
                            accessibilityState={{ busy }}
                        >
                            <Text style={[styles.buttonText, { color: destructive ? "#FFFFFF" : c.onAccent }]}>
                                {busy ? "…" : confirmLabel}
                            </Text>
                        </PressableScale>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    card: {
        width: "100%",
        maxWidth: CARD_WIDTH,
        borderRadius: 20,
        borderWidth: 1,
        padding: 20,
        gap: 8,
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 10 },
        elevation: 12,
    },
    closeButton: {
        position: "absolute",
        top: -13,
        right: 18,
    },
    title: { fontSize: 17, fontFamily: fonts.extrabold },
    message: { fontSize: 13, lineHeight: 19, fontFamily: fonts.semibold },
    input: { height: 48, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, fontFamily: fonts.bold, marginTop: 4 },
    buttons: { flexDirection: "row", gap: 10, marginTop: 12 },
    button: { flex: 1, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    buttonText: { fontSize: 14, fontFamily: fonts.extrabold },
});
