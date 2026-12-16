import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A pressable that shrinks a little while pressed and can give a light tap on the phone. */
export function PressableScale({
    children,
    style,
    haptic = false,
    onPress,
    ...rest
}: Omit<PressableProps, "style" | "children"> & {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    haptic?: boolean;
}) {
    const scale = useSharedValue(1);
    const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

    return (
        <AnimatedPressable
            {...rest}
            style={[style, animated]}
            onPressIn={() => {
                scale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
            }}
            onPressOut={() => {
                scale.value = withSpring(1, { damping: 18, stiffness: 320 });
            }}
            onPress={(e) => {
                if (haptic && Platform.OS !== "web") void Haptics.selectionAsync().catch(() => undefined);
                onPress?.(e);
            }}
        >
            {children}
        </AnimatedPressable>
    );
}
