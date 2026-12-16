import { dayTitle, daysLeftInMonth, expenseDateLabel, monthTitle, perDayLeft } from "./dates";

describe("dates", () => {
    it("names the month", () => {
        expect(monthTitle("2026-12")).toBe("December 2026");
        expect(monthTitle("2027-01")).toBe("January 2027");
    });

    it("names the day without a leading zero", () => {
        expect(dayTitle("2026-12-05")).toBe("5 December");
        expect(dayTitle("2026-12-15")).toBe("15 December");
    });

    it("counts the days left after today", () => {
        expect(daysLeftInMonth("2026-12-13")).toBe(18);
        expect(daysLeftInMonth("2026-12-31")).toBe(0);
        expect(daysLeftInMonth("2028-02-10")).toBe(19);
    });
});

describe("expenseDateLabel", () => {
    it("says Today and Yesterday", () => {
        expect(expenseDateLabel("2026-12-13", "2026-12-13")).toBe("Today, 13 Dec");
        expect(expenseDateLabel("2026-12-12", "2026-12-13")).toBe("Yesterday, 12 Dec");
    });

    it("uses the weekday for older days", () => {
        expect(expenseDateLabel("2026-12-09", "2026-12-13")).toBe("Wednesday, 9 Dec");
        expect(expenseDateLabel("2026-12-06", "2026-12-13")).toBe("Sunday, 6 Dec");
    });

    it("works across a month change", () => {
        expect(expenseDateLabel("2026-11-30", "2026-12-01")).toBe("Yesterday, 30 Nov");
    });
});

describe("perDayLeft", () => {
    it("splits what is left over the remaining days, today included", () => {
        expect(perDayLeft(95000, "2026-12-13")).toBe(5000);
    });

    it("rounds down and never goes below zero", () => {
        expect(perDayLeft(1000, "2026-12-13")).toBe(52);
        expect(perDayLeft(0, "2026-12-13")).toBe(0);
        expect(perDayLeft(-5000, "2026-12-13")).toBe(0);
    });

    it("gives all of it to the last day of the month", () => {
        expect(perDayLeft(7000, "2026-12-31")).toBe(7000);
    });
});
