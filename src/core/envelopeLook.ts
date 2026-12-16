// Picks an icon and a colour family for an envelope from its name, so the app can look
// friendly without storing anything extra. Pure TypeScript: no React, no Expo.

export type IconName =
    | "cart" | "bus" | "fork" | "home" | "phone" | "sparkle" | "coins" | "heart" | "bolt" | "envelope";

export type Hue = "amber" | "blue" | "rose" | "indigo" | "violet" | "cyan" | "green";

export interface EnvelopeLook {
    icon: IconName;
    hue: Hue;
}

const HUES: readonly Hue[] = ["amber", "blue", "rose", "indigo", "violet", "cyan", "green"];

/**
 * A word in the name picks the look. First rule that matches wins.
 * A keyword ending in * matches the start of a word ("groc*" matches "groceries");
 * any other keyword must match the whole word ("fun" does not match "fund").
 */
const RULES: readonly { words: readonly string[]; look: EnvelopeLook }[] = [
    { words: ["groc*", "food", "market*", "supermarket*", "shop*"], look: { icon: "cart", hue: "amber" } },
    { words: ["eat*", "restaurant*", "cafe*", "coffee", "dining", "lunch", "dinner"], look: { icon: "fork", hue: "rose" } },
    { words: ["transport*", "bus", "taxi*", "fuel", "gas", "petrol", "car", "train", "metro"], look: { icon: "bus", hue: "blue" } },
    { words: ["rent", "home", "house", "mortgage"], look: { icon: "home", hue: "indigo" } },
    { words: ["phone*", "mobile", "internet", "wifi"], look: { icon: "phone", hue: "cyan" } },
    { words: ["fun", "entertain*", "movie*", "game*", "leisure", "hobby", "hobbies", "gift*"], look: { icon: "sparkle", hue: "violet" } },
    { words: ["saving*", "invest*", "emergency", "goal*"], look: { icon: "coins", hue: "green" } },
    { words: ["health", "doctor*", "pharmac*", "medic*", "gym"], look: { icon: "heart", hue: "rose" } },
    { words: ["electric*", "water", "utilit*", "steg", "sonede", "bill*"], look: { icon: "bolt", hue: "amber" } },
];

function wordMatches(word: string, keyword: string): boolean {
    return keyword.endsWith("*") ? word.startsWith(keyword.slice(0, -1)) : word === keyword;
}

function hashOf(text: string): number {
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
}

export function envelopeLook(name: string): EnvelopeLook {
    const words = name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    for (const rule of RULES) {
        if (words.some((w) => rule.words.some((k) => wordMatches(w, k)))) return rule.look;
    }
    const key = name.trim().toLowerCase();
    return { icon: "envelope", hue: HUES[hashOf(key) % HUES.length] as Hue };
}
