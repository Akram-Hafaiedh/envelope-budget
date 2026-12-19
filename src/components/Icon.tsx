import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import type { IconName } from "../core/envelopeLook";

export type UiIconName = IconName | "monitor" | "sun" | "moon" | "eye" | "eyeOff" | "plus" | "check" | "close" | "chevron" | "pencil" | "calendar" | "back" | "trash" | "archive" | "info";

type Shape =
    | { t: "p"; d: string }
    | { t: "r"; x: number; y: number; w: number; h: number; rx: number }
    | { t: "c"; cx: number; cy: number; r: number };

const p = (d: string): Shape => ({ t: "p", d });
const r = (x: number, y: number, w: number, h: number, rx: number): Shape => ({ t: "r", x, y, w, h, rx });
const c = (cx: number, cy: number, rad: number): Shape => ({ t: "c", cx, cy, r: rad });

const SHAPES: Record<UiIconName, Shape[]> = {
    cart: [c(9, 20, 1.4), c(17, 20, 1.4), p("M3 4h2.5l2.2 10.2a1 1 0 0 0 1 .8h8.1a1 1 0 0 0 1-.8L19.5 8H6.2")],
    bus: [r(4, 3, 16, 14, 3), p("M4 11h16"), c(8, 14.2, 0.6), c(16, 14.2, 0.6), p("M7 17v2.5M17 17v2.5")],
    fork: [p("M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"), p("M17 21V3c-2.2 1.2-3 3.6-3 6.5V13h3")],
    home: [p("M3.5 11 12 4l8.5 7"), p("M5.5 9.8V20h13V9.8"), p("M10 20v-5h4v5")],
    phone: [r(7, 2.5, 10, 19, 2.5), p("M11 18.5h2")],
    sparkle: [p("M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"), p("M19 16v4M17 18h4")],
    coins: [p("M5 7c0 1.7 3.1 3 7 3s7-1.3 7-3-3.1-3-7-3-7 1.3-7 3z"), p("M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"), p("M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5")],
    heart: [p("M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z")],
    bolt: [p("M13 3 5 13.5h6L10 21l8-10.5h-6z")],
    envelope: [r(3, 5, 18, 14, 3), p("m3.5 7.5 8.5 6 8.5-6")],
    monitor: [r(3, 4, 18, 12, 2.5), p("M8 20h8M12 16v4")],
    sun: [c(12, 12, 4), p("M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4")],
    moon: [p("M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z")],
    eye: [p("M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"), c(12, 12, 3)],
    eyeOff: [p("M3 3l18 18"), p("M10.6 6a9 9 0 0 1 1.4-.1C18 5.9 21.5 12 21.5 12a17 17 0 0 1-3.1 3.9M6.6 7.6A17 17 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 3.2-.6"), p("M9.9 10a3 3 0 0 0 4.1 4.1")],
    plus: [p("M12 5v14M5 12h14")],
    check: [p("m5 12.5 4.5 4.5L19 7.5")],
    close: [p("M6 6l12 12M18 6 6 18")],
    chevron: [p("m9.5 5.5 6.5 6.5-6.5 6.5")],
    back: [p("m14.5 5.5-6.5 6.5 6.5 6.5")],
    pencil: [p("M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z")],
    calendar: [r(4, 5, 16, 15, 3), p("M4 10h16M9 3v4M15 3v4")],
    trash: [p("M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7"), p("M10 11v5M14 11v5")],
    archive: [r(3, 4, 18, 5, 1.5), p("M5 9v9.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V9"), p("M10 13h4")],
    info: [c(12, 12, 9), p("M12 11v5"), c(12, 7.6, 0.9)],
};

export function Icon({
    name,
    color,
    size = 24,
    strokeWidth = 1.8,
}: {
    name: UiIconName;
    color: string;
    size?: number;
    strokeWidth?: number;
}) {
    return (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
                {SHAPES[name].map((s, i) =>
                    s.t === "p" ? <Path key={i} d={s.d} /> : s.t === "r" ? <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} /> : <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} />,
                )}
            </Svg>
        </View>
    );
}
