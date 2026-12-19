import { StyleProp, StyleSheet, ViewStyle } from "react-native";

import { useT } from "../hooks/useT";
import { useTheme } from "../hooks/useTheme";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";

/** The small round ✕ used on cards and sheets. Position it with `style` (e.g. a card's top-right corner). */
export function CloseBadge({ onPress, style, disabled }: { onPress: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
    const c = useTheme();
    const { t } = useT();
    return (
        <PressableScale
            onPress={onPress}
            disabled={disabled}
            style={[styles.badge, { backgroundColor: c.bg, borderColor: c.track }, style]}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
        >
            <Icon name="close" color={c.text} size={13} strokeWidth={2.8} />
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    badge: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
