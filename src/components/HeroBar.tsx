import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

/** Thin progress bar that grows when it appears. percent is 0 to 100. */
export function HeroBar({ percent, fill, track }: { percent: number; fill: string; track: string }) {
    const target = Math.max(0, Math.min(100, percent));
    const progress = useSharedValue(0);

    useEffect(() => {
        progress.value = withTiming(target / 100, { duration: 900, easing: Easing.out(Easing.cubic) });
    }, [target, progress]);

    const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

    return (
        <View
            style={[styles.track, { backgroundColor: track }]}
            accessibilityRole="progressbar"
            accessibilityLabel="Budget spent this month"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(target) }}
        >
            <Animated.View style={[styles.fill, { backgroundColor: fill }, style]} />
        </View>
    );
}

const styles = StyleSheet.create({
    track: { height: 10, borderRadius: 5, overflow: "hidden" },
    fill: { height: "100%", borderRadius: 5 },
});
