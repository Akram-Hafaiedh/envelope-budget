import { setActiveLang } from "../i18n";
import { activeNumberFormat, formatForLang, parseNumberFormat, setActiveNumberFormat } from "./numberFormat";

describe("parseNumberFormat", () => {
    it("null and \"default\" mean same as the language", () => {
        expect(parseNumberFormat(null)).toBeNull();
        expect(parseNumberFormat("default")).toBeNull();
        expect(parseNumberFormat("garbage")).toBeNull();
    });

    it("reads a saved custom format", () => {
        expect(parseNumberFormat(JSON.stringify({ group: "'", decimal: ",", trim: false }))).toEqual({
            group: "'",
            decimal: ",",
            trim: false,
        });
        expect(parseNumberFormat(JSON.stringify({ group: "", decimal: ".", trim: true }))).toEqual({
            group: "",
            decimal: ".",
            trim: true,
        });
    });

    it("rejects bad separators and a group equal to the decimal", () => {
        expect(parseNumberFormat(JSON.stringify({ group: "@", decimal: ",", trim: true }))).toBeNull();
        expect(parseNumberFormat(JSON.stringify({ group: ".", decimal: ".", trim: true }))).toBeNull();
        expect(parseNumberFormat(JSON.stringify({ group: ",", decimal: "x", trim: true }))).toBeNull();
        expect(parseNumberFormat(JSON.stringify({ group: " ", decimal: ",", trim: "yes" }))).toBeNull();
    });
});

describe("activeNumberFormat", () => {
    afterEach(() => {
        setActiveLang("en");
        setActiveNumberFormat(null);
    });

    it("follows the language by default", () => {
        expect(activeNumberFormat()).toEqual(formatForLang("en"));
        setActiveLang("fr");
        expect(activeNumberFormat()).toEqual(formatForLang("fr"));
    });

    it("a custom format wins over the language", () => {
        setActiveNumberFormat({ group: "'", decimal: ".", trim: false });
        setActiveLang("fr");
        expect(activeNumberFormat()).toEqual({ group: "'", decimal: ".", trim: false });
        setActiveNumberFormat(null);
        expect(activeNumberFormat()).toEqual(formatForLang("fr"));
    });
});
