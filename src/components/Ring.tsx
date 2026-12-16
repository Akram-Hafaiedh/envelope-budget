import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { fonts } from "../hooks/useTheme";
import { Icon } from "./Icon";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 54;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Progress ring that fills in when it appears. percent is 0 to 100. Full rings show a check mark. */
export function Ring({
    percent,
    color,
    track,
    labelColor,
    done = false,
}: {
    percent: number;
    color: string;
    track: string;
    labelColor: string;
    done?: boolean;
}) {
    const shown = Math.max(0, Math.min(100, percent));
    const progress = useSharedValue(0);

    useEffect(() => {
        progress.value = withTiming(shown / 100, { duration: 800, easing: Easing.out(Easing.cubic) });
    }, [shown, progress]);

    const animatedProps = useAnimatedProps(() => ({
        strokeDashoffset: CIRCUMFERENCE * (1 - progress.value),
    }));

    return (
        <View style={styles.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={SIZE} height={SIZE}>
                <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={track} strokeWidth={STROKE} fill="none" />
                <AnimatedCircle
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    stroke={color}
                    strokeWidth={STROKE}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                    animatedProps={animatedProps}
                    transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
            </Svg>
            <View style={styles.center}>
                {done ? (
                    <Icon name="check" color={color} size={22} strokeWidth={2.4} />
                ) : (
                    <Text style={[styles.label, { color: labelColor }]}>{Math.round(percent)}%</Text>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    box: { width: SIZE, height: SIZE },
    center: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
    label: { fontSize: 12, fontFamily: fonts.extrabold },
});
