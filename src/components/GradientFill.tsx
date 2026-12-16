import { StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

export interface GradientStop {
    offset: number;
    color: string;
    opacity?: number;
}

let nextId = 0;

/** Fills its parent with a straight gradient. Put it first inside a View that clips with overflow hidden. */
export function GradientFill({
    stops,
    vertical = false,
}: {
    stops: readonly GradientStop[];
    /** false: diagonal top-left to bottom-right. true: top to bottom. */
    vertical?: boolean;
}) {
    const id = `g${(nextId += 1)}`;
    return (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
            <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2={vertical ? "0" : "1"} y2="1">
                    {stops.map((s) => (
                        <Stop key={s.offset} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity ?? 1} />
                    ))}
                </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
    );
}
