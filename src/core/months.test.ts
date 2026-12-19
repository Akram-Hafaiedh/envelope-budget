import { asOfDate, canViewMonth, previousMonth, nextMonth, toIsoDate } from "./months";

describe("nextMonth", () => {
  it("moves to the next month, and across the year end", () => {
    expect(nextMonth("2026-11")).toBe("2026-12");
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2026-01")).toBe("2026-02");
    expect(nextMonth("2026-09")).toBe("2026-10");
  });

  it.each(["", "2026", "2026-13", "2026-00", "2026-1", "26-12-01"])("rejects %j", (bad) => {
    expect(() => nextMonth(bad)).toThrow();
  });
});

describe("toIsoDate", () => {
  it("uses the local calendar day, padded", () => {
    expect(toIsoDate(new Date(2026, 11, 13, 23, 59))).toBe("2026-12-13"); // 23:59 is still the 13th
    expect(toIsoDate(new Date(2027, 0, 5, 0, 1))).toBe("2027-01-05");
  });
});

describe("month navigation helpers (step 5.1)", () => {
    it("previousMonth goes back across a year end", () => {
        expect(previousMonth("2026-12")).toBe("2026-11");
        expect(previousMonth("2026-01")).toBe("2025-12");
        expect(() => previousMonth("2026-13")).toThrow();
    });

    it("any valid month can be viewed, past or future", () => {
        expect(canViewMonth("2020-03")).toBe(true);
        expect(canViewMonth("2026-12")).toBe(true);
        expect(canViewMonth("2035-06")).toBe(true);
        expect(canViewMonth("nonsense")).toBe(false);
        expect(canViewMonth("2026-13")).toBe(false);
    });

    it("asOfDate is today now, the last day of a past month, the first day of a later one", () => {
        expect(asOfDate("2026-12", "2026-12-18")).toBe("2026-12-18");
        expect(asOfDate("2026-11", "2026-12-18")).toBe("2026-11-30");
        expect(asOfDate("2026-02", "2026-12-18")).toBe("2026-02-28");
        expect(asOfDate("2028-02", "2028-05-01")).toBe("2028-02-29");
        expect(asOfDate("2027-01", "2026-12-18")).toBe("2027-01-01");
    });

});
