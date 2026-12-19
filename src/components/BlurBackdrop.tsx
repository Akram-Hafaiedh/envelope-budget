import { BlurView } from "expo-blur";
import { Pressable, StyleSheet, View } from "react-native";

/**
 * Full-screen tap-to-dismiss layer for modals: a real blur over the screen plus a light dim.
 * The dim stays if the platform cannot blur (some web browsers), so the overlay never looks broken.
 */
export function BlurBackdrop({ onPress, accessibilityLabel }: { onPress: () => void; accessibilityLabel?: string }) {
    return (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, styles.dim]} pointerEvents="none" />
            <Pressable style={StyleSheet.absoluteFill} onPress={onPress} accessibilityLabel={accessibilityLabel} />
        </View>
    );
}

const styles = StyleSheet.create({
    dim: { backgroundColor: "rgba(0,0,0,0.22)" },
});
