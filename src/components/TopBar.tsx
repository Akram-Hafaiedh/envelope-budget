import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { fonts, useTheme } from "../hooks/useTheme";
import { useT } from "../hooks/useT";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";

/** Round button on the left, a title in the middle and an optional action on the right. */
export function TopBar({
    icon,
    onPress,
    title,
    right,
}: {
    icon: "close" | "back";
    onPress: () => void;
    title: string;
    right?: ReactNode;
}) {
    const c = useTheme();
    const { t } = useT();
    return (
        <View style={styles.row}>
            <PressableScale
                onPress={onPress}
                style={[styles.button, { backgroundColor: c.card, borderColor: c.track }]}
                accessibilityRole="button"
                accessibilityLabel={icon === "close" ? t("common.close") : t("common.back")}
            >
                <Icon name={icon} color={c.text} size={20} strokeWidth={2.2} />
            </PressableScale>
            <Text style={[styles.title, { color: icon === "back" ? c.muted : c.text, fontSize: icon === "back" ? 13 : 17 }]} numberOfLines={1}>
                {title}
            </Text>
            <View style={styles.right}>{right}</View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 44 },
    button: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1 },
    title: { flex: 1, textAlign: "center", fontFamily: fonts.extrabold },
    right: { minWidth: 44, alignItems: "flex-end" },
});
