import { monthStatuses, paceAlert, totals, unassigned } from "../core/envelopes";
import { SAMPLE_INCOME, SAMPLE_MONTH, SAMPLE_TODAY, sampleEnvelopes, sampleExpenses } from "./sampleData";

describe("sample data", () => {
    const statuses = monthStatuses(sampleEnvelopes, sampleExpenses, SAMPLE_MONTH);
    const by = (id: string) => statuses.find((s) => s.id === id)!;

    it("shows a mix of states for the demo screen", () => {
        expect(by("rent")).toMatchObject({ spent: 450000, remaining: 0, level: "warning" });
        expect(by("groceries")).toMatchObject({ spent: 215000, usedPercent: 71, level: "ok" });
        expect(by("transport")).toMatchObject({ spent: 92000, remaining: -12000, level: "over" });
        expect(by("savings")).toMatchObject({ spent: 0, level: "ok" });
    });

    it("flags only groceries for spending too fast", () => {
        const flagged = statuses.filter((s) => paceAlert(s, SAMPLE_TODAY)).map((s) => s.id);
        expect(flagged).toEqual(["groceries"]);
    });

    it("adds up, ignoring November", () => {
        expect(totals(statuses)).toEqual({ budgeted: 1185000, spent: 824000, remaining: 361000 });
        expect(unassigned(SAMPLE_INCOME, sampleEnvelopes)).toBe(15000);
    });
});
