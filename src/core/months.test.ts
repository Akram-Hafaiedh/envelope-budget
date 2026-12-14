import { nextMonth, toIsoDate } from "./months";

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
